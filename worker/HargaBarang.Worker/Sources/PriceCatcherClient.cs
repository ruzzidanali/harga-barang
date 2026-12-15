using System.Net;

namespace HargaBarang.Worker.Sources;

/// <summary>Downloads PriceCatcher files from data.gov.my's public storage.</summary>
public sealed class PriceCatcherClient(HttpClient http, string baseUrl = PriceCatcherClient.DefaultBase)
{
    public const string DefaultBase = "https://storage.data.gov.my/pricecatcher";

    private readonly string _base = baseUrl.TrimEnd('/');

    public static string MonthUrl(string baseUrl, YearMonth m) => $"{baseUrl.TrimEnd('/')}/pricecatcher_{m}.parquet";

    /// <summary>The month's file, or null when it isn't published yet.</summary>
    public async Task<Stream?> GetMonthAsync(YearMonth m, CancellationToken ct)
    {
        var res = await http.GetAsync(MonthUrl(_base, m), HttpCompletionOption.ResponseHeadersRead, ct);
        // The storage bucket answers 403 or 404 for a file that doesn't exist (yet).
        if (res.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.Forbidden)
        {
            res.Dispose();
            return null;
        }
        res.EnsureSuccessStatusCode();
        return await Buffer(res, ct);
    }

    public Task<Stream> GetItemLookupAsync(CancellationToken ct) => GetRequiredAsync($"{_base}/lookup_item.parquet", ct);

    public Task<Stream> GetPremiseLookupAsync(CancellationToken ct) => GetRequiredAsync($"{_base}/lookup_premise.parquet", ct);

    private async Task<Stream> GetRequiredAsync(string url, CancellationToken ct)
    {
        var res = await http.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, ct);
        res.EnsureSuccessStatusCode();
        return await Buffer(res, ct);
    }

    // Parquet needs a seekable stream, so the download is copied into memory (a month is a few tens of MB).
    private static async Task<Stream> Buffer(HttpResponseMessage res, CancellationToken ct)
    {
        using (res)
        {
            var ms = new MemoryStream();
            await res.Content.CopyToAsync(ms, ct);
            ms.Position = 0;
            return ms;
        }
    }
}
