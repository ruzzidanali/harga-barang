using System.Net;
using HargaBarang.Worker.Sources;
using Parquet.Serialization;

namespace HargaBarang.Worker.Tests;

public class ImportPlannerTests
{
    private static DateOnly D(string s) => DateOnly.Parse(s);
    private static string Months(IEnumerable<YearMonth> m) => string.Join(",", m);

    [Fact]
    public void MonthsToRead_first_run_is_12_months()
    {
        var m = ImportPlanner.MonthsToRead(D("2026-12-15"), null);
        Assert.Equal(12, m.Count);
        Assert.Equal("2026-01", m[0].ToString());
        Assert.Equal("2026-12", m[^1].ToString());
    }

    [Fact]
    public void MonthsToRead_adds_previous_month_in_first_week()
    {
        Assert.Equal("2026-11,2026-12", Months(ImportPlanner.MonthsToRead(D("2026-12-03"), D("2026-12-02"))));
    }

    [Fact]
    public void MonthsToRead_only_current_month_after_first_week()
    {
        Assert.Equal("2026-12", Months(ImportPlanner.MonthsToRead(D("2026-12-20"), D("2026-12-19"))));
    }

    [Fact]
    public void MonthsToRead_fills_gap()
    {
        Assert.Equal("2026-09,2026-10,2026-11,2026-12",
            Months(ImportPlanner.MonthsToRead(D("2026-12-20"), D("2026-09-28"))));
    }

    [Fact]
    public void MonthsToRead_gap_is_capped_at_12_months()
    {
        var m = ImportPlanner.MonthsToRead(D("2026-12-20"), D("2024-01-15"));
        Assert.Equal(12, m.Count);
        Assert.Equal("2026-01", m[0].ToString());
    }

    [Fact]
    public void MonthsToRead_includes_month_where_the_next_week_started()
    {
        // Last data Sat 5 Dec; the next day's week began Mon 30 Nov, so November must be re-read
        // or that week would be stored with only its December days.
        Assert.Equal("2026-11,2026-12", Months(ImportPlanner.MonthsToRead(D("2026-12-20"), D("2026-12-05"))));
    }

    [Fact]
    public void MonthsToRead_crosses_year_in_first_week()
    {
        Assert.Equal("2025-12,2026-01", Months(ImportPlanner.MonthsToRead(D("2026-01-05"), D("2026-01-04"))));
    }
}

public class PriceCatcherClientTests
{
    private sealed class StubHandler(HttpStatusCode status) : HttpMessageHandler
    {
        public Uri? LastUri { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            LastUri = request.RequestUri;
            return Task.FromResult(new HttpResponseMessage(status) { Content = new ByteArrayContent([1, 2, 3]) });
        }
    }

    [Fact]
    public void MonthUrl_format()
    {
        Assert.Equal("https://storage.data.gov.my/pricecatcher/pricecatcher_2026-11.parquet",
            PriceCatcherClient.MonthUrl("https://storage.data.gov.my/pricecatcher", new YearMonth(2026, 11)));
    }

    [Fact]
    public async Task GetMonth_404_returns_null()
    {
        var client = new PriceCatcherClient(new HttpClient(new StubHandler(HttpStatusCode.NotFound)));
        Assert.Null(await client.GetMonthAsync(new YearMonth(2026, 12), CancellationToken.None));
    }

    [Fact]
    public async Task GetMonth_403_returns_null()
    {
        // S3-style storage answers 403 for a key that doesn't exist yet.
        var client = new PriceCatcherClient(new HttpClient(new StubHandler(HttpStatusCode.Forbidden)));
        Assert.Null(await client.GetMonthAsync(new YearMonth(2026, 12), CancellationToken.None));
    }

    [Fact]
    public async Task GetMonth_500_throws()
    {
        var client = new PriceCatcherClient(new HttpClient(new StubHandler(HttpStatusCode.InternalServerError)));
        await Assert.ThrowsAsync<HttpRequestException>(() => client.GetMonthAsync(new YearMonth(2026, 12), CancellationToken.None));
    }

    [Fact]
    public async Task GetMonth_ok_returns_stream_from_month_url()
    {
        var handler = new StubHandler(HttpStatusCode.OK);
        var client = new PriceCatcherClient(new HttpClient(handler), "https://example.test/pc");
        await using var s = await client.GetMonthAsync(new YearMonth(2026, 2), CancellationToken.None);
        Assert.NotNull(s);
        Assert.Equal("https://example.test/pc/pricecatcher_2026-02.parquet", handler.LastUri!.ToString());
    }
}

public class ParquetReadersTests
{
    // Column names must match PriceCatcher's, hence lower-case properties.
#pragma warning disable IDE1006
    private sealed class PriceStringDate
    {
        public string? date { get; set; }
        public long? premise_code { get; set; }
        public long? item_code { get; set; }
        public double? price { get; set; }
    }

    private sealed class PriceDateTime
    {
        public DateTime date { get; set; }
        public int premise_code { get; set; }
        public int item_code { get; set; }
        public float price { get; set; }
    }

    private sealed class Premise
    {
        public long? premise_code { get; set; }
        public string? premise { get; set; }
        public string? address { get; set; }
        public string? premise_type { get; set; }
        public string? state { get; set; }
        public string? district { get; set; }
    }

    private sealed class Item
    {
        public long? item_code { get; set; }
        public string? item { get; set; }
        public string? unit { get; set; }
        public string? item_group { get; set; }
        public string? item_category { get; set; }
    }
#pragma warning restore IDE1006

    private static async Task<MemoryStream> Write<T>(IEnumerable<T> rows)
    {
        var ms = new MemoryStream();
        await ParquetSerializer.SerializeAsync(rows, ms);
        ms.Position = 0;
        return ms;
    }

    [Fact]
    public async Task ReadPrices_handles_string_dates_and_skips_nulls()
    {
        await using var ms = await Write(new[]
        {
            new PriceStringDate { date = "2026-12-01", premise_code = 5, item_code = 7, price = 4.5 },
            new PriceStringDate { date = "2026-12-01", premise_code = 5, item_code = 8, price = null },
            new PriceStringDate { date = "2026-12-01", premise_code = null, item_code = 9, price = 1 },
        });

        var rows = await ParquetReaders.ReadPricesAsync(ms);

        var row = Assert.Single(rows);
        Assert.Equal(new PriceRow(new DateOnly(2026, 12, 1), 5, 7, 4.5m), row);
    }

    [Fact]
    public async Task ReadPrices_handles_datetime_dates_and_float_prices()
    {
        await using var ms = await Write(new[]
        {
            new PriceDateTime { date = new DateTime(2026, 12, 2), premise_code = 1, item_code = 2, price = 3.2f },
        });

        var row = Assert.Single(await ParquetReaders.ReadPricesAsync(ms));

        Assert.Equal(new DateOnly(2026, 12, 2), row.Date);
        Assert.Equal(3.20m, row.Price);
    }

    [Fact]
    public async Task ReadPrices_skips_huge_and_non_finite_values()
    {
        await using var ms = await Write(new[]
        {
            new PriceStringDate { date = "2026-12-01", premise_code = 5, item_code = 7, price = 1e30 },
            new PriceStringDate { date = "2026-12-01", premise_code = 5, item_code = 8, price = double.NaN },
            new PriceStringDate { date = "2026-12-01", premise_code = 5, item_code = 9, price = 2.5 },
        });

        var row = Assert.Single(await ParquetReaders.ReadPricesAsync(ms));

        Assert.Equal(9, row.ItemCode);
    }

    [Fact]
    public async Task ReadPremises_skips_minus_one()
    {
        await using var ms = await Write(new[]
        {
            new Premise { premise_code = -1, premise = "", address = "" },
            new Premise { premise_code = 10, premise = "Mydin", address = "Jalan 1", premise_type = "Pasar Raya", state = "Selangor", district = "Petaling" },
        });

        var p = Assert.Single(await ParquetReaders.ReadPremisesAsync(ms));

        Assert.Equal(new PremiseLookup(10, "Mydin", "Jalan 1", "Pasar Raya", "Selangor", "Petaling"), p);
    }

    [Fact]
    public async Task ReadItems_maps_columns()
    {
        await using var ms = await Write(new[]
        {
            new Item { item_code = 1, item = "AYAM BERSIH - STANDARD", unit = "1kg", item_group = "BARANGAN SEGAR", item_category = "AYAM" },
            new Item { item_code = -1, item = "" },
        });

        var i = Assert.Single(await ParquetReaders.ReadItemsAsync(ms));

        Assert.Equal(new ItemLookup(1, "AYAM BERSIH - STANDARD", "1kg", "BARANGAN SEGAR", "AYAM"), i);
    }
}
