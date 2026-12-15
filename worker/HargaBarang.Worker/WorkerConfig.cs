using System.Globalization;
using HargaBarang.Worker.Sources;

namespace HargaBarang.Worker;

public sealed record WorkerConfig(string Db, string? RevalidateUrl, string? RevalidateToken, DateOnly Today, string SourceBase)
{
    private static readonly TimeSpan MalaysiaOffset = TimeSpan.FromHours(8);

    public static WorkerConfig FromEnv(IDictionary<string, string?> env, DateTimeOffset nowUtc)
    {
        string? Get(string key) => env.TryGetValue(key, out var v) && !string.IsNullOrWhiteSpace(v) ? v.Trim() : null;

        var db = Get("HB_DB") ?? throw new InvalidOperationException("HB_DB is not set");
        var today = Get("HB_TODAY") is { } t
            ? DateOnly.ParseExact(t, "yyyy-MM-dd", CultureInfo.InvariantCulture)
            : DateOnly.FromDateTime(nowUtc.ToOffset(MalaysiaOffset).DateTime);

        return new WorkerConfig(db, Get("HB_REVALIDATE_URL"), Get("HB_REVALIDATE_TOKEN"), today,
            Get("HB_SOURCE_BASE") ?? PriceCatcherClient.DefaultBase);
    }

    public static WorkerConfig FromProcess() =>
        FromEnv(Environment.GetEnvironmentVariables().Cast<System.Collections.DictionaryEntry>()
                .ToDictionary(e => (string)e.Key, e => (string?)e.Value), DateTimeOffset.UtcNow);
}
