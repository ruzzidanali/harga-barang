using HargaBarang.Worker;
using HargaBarang.Worker.Aggregation;
using HargaBarang.Worker.Data;
using HargaBarang.Worker.Sources;
using Npgsql;

// Harga Barang import: PriceCatcher (data.gov.my) → Supabase schema harga_barang.
// Configuration comes from environment variables; see worker/README.md.

var config = WorkerConfig.FromProcess();
using var cts = new CancellationTokenSource(TimeSpan.FromMinutes(25));
var ct = cts.Token;

await using var ds = NpgsqlDataSource.Create(config.Db);
var store = new PriceStore(ds);
using var http = new HttpClient { Timeout = TimeSpan.FromMinutes(5) };
http.DefaultRequestHeaders.UserAgent.ParseAdd("HargaBarang/1.0 (+https://github.com/ruzzidanali/harga-barang)");
var source = new PriceCatcherClient(http, config.SourceBase);

var runId = await store.StartRunAsync(ct);
var monthsRead = "";
long rowsRead = 0;
DateOnly? lastDataDate = null;

try
{
    Console.WriteLine($"Harga Barang import for {config.Today:yyyy-MM-dd}");

    await using var itemStream = await source.GetItemLookupAsync(ct);
    var items = await ParquetReaders.ReadItemsAsync(itemStream);
    await using var premiseStream = await source.GetPremiseLookupAsync(ct);
    var premises = await ParquetReaders.ReadPremisesAsync(premiseStream);
    Console.WriteLine($"Lookups: {items.Count} items, {premises.Count} premises");

    var lastImported = await store.GetLastImportedDateAsync(ct);
    var months = ImportPlanner.MonthsToRead(config.Today, lastImported);
    var rows = new List<PriceRow>();
    var read = new List<string>();
    foreach (var m in months)
    {
        await using var stream = await source.GetMonthAsync(m, ct);
        if (stream is null)
        {
            Console.WriteLine($"{m}: not published yet");
            continue;
        }
        var monthRows = await ParquetReaders.ReadPricesAsync(stream);
        Console.WriteLine($"{m}: {monthRows.Count:N0} rows");
        rows.AddRange(monthRows);
        read.Add(m.ToString());
    }
    monthsRead = string.Join(",", read);
    rowsRead = rows.Count;

    var premiseMap = premises.ToDictionary(p => p.PremiseCode);
    var result = Aggregator.Build(rows, lastImported, premiseMap);
    var newest = rows.Where(r => r.Price > 0).Select(r => (DateOnly?)r.Date).DefaultIfEmpty(null).Max();
    lastDataDate = newest is { } n && (lastImported is null || n > lastImported) ? n : lastImported;

    await store.WriteAsync(items, premises, result, config.Today, ct);
    await store.FinishRunAsync(runId, "ok", monthsRead, lastDataDate, rowsRead, null, ct);

    Console.WriteLine($"OK: months {monthsRead}, {rowsRead:N0} rows read, {result.Latest.Count:N0} latest prices, " +
                      $"{result.National.Count:N0} national days, data up to {lastDataDate:yyyy-MM-dd}");

    await Revalidate(http, config, ct);
    return 0;
}
catch (Exception ex)
{
    Console.Error.WriteLine($"FAILED: {ex}");
    try
    {
        await store.FinishRunAsync(runId, "failed", monthsRead, lastDataDate, rowsRead, ex.Message, CancellationToken.None);
    }
    catch (Exception logEx)
    {
        Console.Error.WriteLine($"Could not record the failure: {logEx.Message}");
    }
    return 1;
}

static async Task Revalidate(HttpClient http, WorkerConfig config, CancellationToken ct)
{
    if (config.RevalidateUrl is null || config.RevalidateToken is null)
    {
        Console.WriteLine("Revalidate skipped (HB_REVALIDATE_URL / HB_REVALIDATE_TOKEN not set)");
        return;
    }
    try
    {
        using var req = new HttpRequestMessage(HttpMethod.Post, config.RevalidateUrl);
        req.Headers.Add("x-revalidate-token", config.RevalidateToken);
        using var res = await http.SendAsync(req, ct);
        Console.WriteLine($"Revalidate: {(int)res.StatusCode}");
    }
    catch (Exception ex)
    {
        // The data is already saved; a stale page cache is not worth failing the run for.
        Console.WriteLine($"Revalidate failed (ignored): {ex.Message}");
    }
}
