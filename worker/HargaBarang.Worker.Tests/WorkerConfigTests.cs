namespace HargaBarang.Worker.Tests;

public class WorkerConfigTests
{
    private static readonly DateTimeOffset Now = DateTimeOffset.Parse("2026-12-14T17:30:00Z");

    [Fact]
    public void FromEnv_requires_HB_DB()
    {
        var ex = Assert.Throws<InvalidOperationException>(() => WorkerConfig.FromEnv(new Dictionary<string, string?>(), Now));
        Assert.Equal("HB_DB is not set", ex.Message);
    }

    [Fact]
    public void FromEnv_today_is_KL_date()
    {
        var c = WorkerConfig.FromEnv(new Dictionary<string, string?> { ["HB_DB"] = "Host=x" }, Now);
        Assert.Equal(new DateOnly(2026, 12, 15), c.Today);
        Assert.Equal("https://storage.data.gov.my/pricecatcher", c.SourceBase);
        Assert.Null(c.RevalidateUrl);
    }

    [Fact]
    public void FromEnv_HB_TODAY_overrides()
    {
        var c = WorkerConfig.FromEnv(new Dictionary<string, string?>
        {
            ["HB_DB"] = "Host=x",
            ["HB_TODAY"] = "2026-11-30",
            ["HB_SOURCE_BASE"] = "https://mirror.test/pc",
            ["HB_REVALIDATE_URL"] = "https://site.test/api/revalidate",
            ["HB_REVALIDATE_TOKEN"] = "t",
        }, Now);
        Assert.Equal(new DateOnly(2026, 11, 30), c.Today);
        Assert.Equal("https://mirror.test/pc", c.SourceBase);
        Assert.Equal("https://site.test/api/revalidate", c.RevalidateUrl);
    }

    [Fact]
    public void FromEnv_blank_values_count_as_unset()
    {
        var c = WorkerConfig.FromEnv(new Dictionary<string, string?> { ["HB_DB"] = "Host=x", ["HB_TODAY"] = "", ["HB_REVALIDATE_URL"] = " " }, Now);
        Assert.Equal(new DateOnly(2026, 12, 15), c.Today);
        Assert.Null(c.RevalidateUrl);
    }
}
