using HargaBarang.Worker;
using HargaBarang.Worker.Aggregation;

namespace HargaBarang.Worker.Tests;

public class AggregatorTests
{
    private static readonly Dictionary<int, PremiseLookup> Premises = new()
    {
        [1] = new PremiseLookup(1, "Shop 1", "Jalan 1", "Pasar Raya", "Selangor", "Petaling"),
        [2] = new PremiseLookup(2, "Shop 2", "Jalan 2", "Pasar Raya", "Selangor", "Klang"),
    };

    private static DateOnly D(string s) => DateOnly.Parse(s);

    [Fact]
    public void Latest_keeps_newest_row_per_item_and_premise()
    {
        var rows = new List<PriceRow>
        {
            new(D("2026-12-01"), 1, 10, 5.00m),
            new(D("2026-12-03"), 1, 10, 6.00m),
        };

        var r = Aggregator.Build(rows, null, Premises);

        var latest = Assert.Single(r.Latest);
        Assert.Equal(6.00m, latest.Price);
        Assert.Equal(D("2026-12-03"), latest.PriceDate);
    }

    [Fact]
    public void Drops_non_positive_prices()
    {
        var rows = new List<PriceRow>
        {
            new(D("2026-12-01"), 1, 10, 0.00m),
            new(D("2026-12-01"), 1, 11, -1.00m),
        };

        var r = Aggregator.Build(rows, null, Premises);

        Assert.Empty(r.Latest);
        Assert.Empty(r.National);
        Assert.Empty(r.StateWeekly);
        Assert.Empty(r.DistrictMonthly);
    }

    [Fact]
    public void Only_new_dates_feed_latest()
    {
        var rows = new List<PriceRow>
        {
            new(D("2026-12-01"), 1, 10, 5.00m),
            new(D("2026-12-03"), 2, 10, 7.00m),
        };

        var r = Aggregator.Build(rows, D("2026-12-02"), Premises);

        var latest = Assert.Single(r.Latest);
        Assert.Equal(2, latest.PremiseCode);
        Assert.DoesNotContain(r.National, n => n.Date == D("2026-12-01"));
    }

    [Fact]
    public void Recomputes_whole_week_from_all_rows()
    {
        // Monday 2026-12-07 is old (already imported), Thursday 2026-12-10 is new.
        var rows = new List<PriceRow>
        {
            new(D("2026-12-07"), 1, 10, 4.00m),
            new(D("2026-12-10"), 1, 10, 6.00m),
        };

        var r = Aggregator.Build(rows, D("2026-12-09"), Premises);

        var week = Assert.Single(r.StateWeekly);
        Assert.Equal("Selangor", week.State);
        Assert.Equal(D("2026-12-07"), week.WeekStart);
        Assert.Equal(5.00m, week.Avg);
        Assert.Equal(2, week.N);

        var month = Assert.Single(r.DistrictMonthly);
        Assert.Equal(D("2026-12-01"), month.Month);
        Assert.Equal(2, month.N);
    }

    [Fact]
    public void Unknown_premise_counts_nationally_only()
    {
        var rows = new List<PriceRow>
        {
            new(D("2026-12-10"), 999, 10, 3.00m),
            new(D("2026-12-10"), 1, 10, 5.00m),
        };

        var r = Aggregator.Build(rows, null, Premises);

        var national = Assert.Single(r.National);
        Assert.Equal(2, national.N);
        Assert.Equal(1, Assert.Single(r.StateWeekly).N);
        Assert.Equal(1, Assert.Single(r.DistrictMonthly).N);
        Assert.Contains(r.Latest, l => l.PremiseCode == 999);
    }

    [Fact]
    public void Median_even_and_odd()
    {
        var even = Enumerable.Range(1, 4).Select(i => new PriceRow(D("2026-12-10"), i, 10, i)).ToList();
        var odd = Enumerable.Range(1, 3).Select(i => new PriceRow(D("2026-12-10"), i, 20, i)).ToList();

        var r = Aggregator.Build(even.Concat(odd).ToList(), null, Premises);

        Assert.Equal(2.50m, r.National.Single(n => n.ItemCode == 10).Median);
        Assert.Equal(2.00m, r.National.Single(n => n.ItemCode == 20).Median);
        Assert.Equal(1.00m, r.National.Single(n => n.ItemCode == 10).Min);
        Assert.Equal(4.00m, r.National.Single(n => n.ItemCode == 10).Max);
    }

    [Fact]
    public void Rounds_half_away_from_zero()
    {
        var rows = new List<PriceRow>
        {
            new(D("2026-12-10"), 1, 10, 1.005m),
            new(D("2026-12-10"), 2, 10, 1.005m),
        };

        var r = Aggregator.Build(rows, null, Premises);

        Assert.Equal(1.01m, Assert.Single(r.National).Avg);
    }

    [Fact]
    public void WeekStart_is_monday()
    {
        Assert.Equal(D("2026-12-07"), Aggregator.WeekStart(D("2026-12-13"))); // Sunday
        Assert.Equal(D("2026-12-07"), Aggregator.WeekStart(D("2026-12-07"))); // Monday
        Assert.Equal(D("2026-11-30"), Aggregator.WeekStart(D("2026-12-01"))); // Tuesday, week starts in November
    }

    [Fact]
    public void Drops_absurdly_large_prices()
    {
        // numeric(10,2) holds at most 99,999,999.99; one junk row must not fail the whole import.
        var rows = new List<PriceRow>
        {
            new(D("2026-12-10"), 1, 10, 250_000_000m),
            new(D("2026-12-10"), 1, 11, 4.20m),
        };

        var r = Aggregator.Build(rows, null, Premises);

        var latest = Assert.Single(r.Latest);
        Assert.Equal(11, latest.ItemCode);
        Assert.DoesNotContain(r.National, n => n.ItemCode == 10);
    }
}
