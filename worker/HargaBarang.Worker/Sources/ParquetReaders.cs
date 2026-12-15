using System.Globalization;
using Parquet;
using Parquet.Schema;

namespace HargaBarang.Worker.Sources;

/// <summary>Reads PriceCatcher parquet files by column name, tolerating the column types DOSM has used.</summary>
public static class ParquetReaders
{
    public static async Task<List<PriceRow>> ReadPricesAsync(Stream s)
    {
        var rows = new List<PriceRow>();
        await foreach (var c in ReadColumnsAsync(s, "date", "premise_code", "item_code", "price"))
        {
            for (var i = 0; i < c.Length; i++)
            {
                var date = ToDate(c["date"].GetValue(i));
                var premise = ToInt(c["premise_code"].GetValue(i));
                var item = ToInt(c["item_code"].GetValue(i));
                var price = ToDecimal(c["price"].GetValue(i));
                if (date is null || premise is null || item is null || price is null) continue;
                rows.Add(new PriceRow(date.Value, premise.Value, item.Value, price.Value));
            }
        }
        return rows;
    }

    public static async Task<List<ItemLookup>> ReadItemsAsync(Stream s)
    {
        var rows = new List<ItemLookup>();
        await foreach (var c in ReadColumnsAsync(s, "item_code", "item", "unit", "item_group", "item_category"))
        {
            for (var i = 0; i < c.Length; i++)
            {
                var code = ToInt(c["item_code"].GetValue(i));
                var name = ToText(c["item"].GetValue(i));
                if (code is null or < 0 || name is null) continue;
                rows.Add(new ItemLookup(code.Value, name,
                    ToText(c["unit"].GetValue(i)), ToText(c["item_group"].GetValue(i)), ToText(c["item_category"].GetValue(i))));
            }
        }
        return rows;
    }

    public static async Task<List<PremiseLookup>> ReadPremisesAsync(Stream s)
    {
        var rows = new List<PremiseLookup>();
        await foreach (var c in ReadColumnsAsync(s, "premise_code", "premise", "address", "premise_type", "state", "district"))
        {
            for (var i = 0; i < c.Length; i++)
            {
                var code = ToInt(c["premise_code"].GetValue(i));
                var name = ToText(c["premise"].GetValue(i));
                if (code is null or < 0 || name is null) continue;
                rows.Add(new PremiseLookup(code.Value, name,
                    ToText(c["address"].GetValue(i)), ToText(c["premise_type"].GetValue(i)),
                    ToText(c["state"].GetValue(i)), ToText(c["district"].GetValue(i))));
            }
        }
        return rows;
    }

    /// <summary>One row group at a time: the named columns, all the same length.</summary>
    private sealed class Columns(Dictionary<string, Array> data, int length)
    {
        public int Length { get; } = length;
        public Array this[string name] => data[name];
    }

    private static async IAsyncEnumerable<Columns> ReadColumnsAsync(Stream s, params string[] names)
    {
        using var reader = await ParquetReader.CreateAsync(s);
        var fields = reader.Schema.GetDataFields();
        var wanted = new Dictionary<string, DataField>();
        foreach (var name in names)
        {
            var f = fields.FirstOrDefault(x => string.Equals(x.Name, name, StringComparison.OrdinalIgnoreCase))
                    ?? throw new InvalidDataException($"Parquet file has no '{name}' column (has: {string.Join(", ", fields.Select(x => x.Name))})");
            wanted[name] = f;
        }

        for (var g = 0; g < reader.RowGroupCount; g++)
        {
            using var rg = reader.OpenRowGroupReader(g);
            var data = new Dictionary<string, Array>();
            foreach (var (name, field) in wanted)
            {
                var col = await rg.ReadColumnAsync(field);
                data[name] = col.Data;
            }
            yield return new Columns(data, (int)rg.RowCount);
        }
    }

    internal static DateOnly? ToDate(object? v) => v switch
    {
        null => null,
        DateOnly d => d,
        DateTime dt => DateOnly.FromDateTime(dt),
        DateTimeOffset dto => DateOnly.FromDateTime(dto.UtcDateTime),
        string s when DateOnly.TryParse(s.Length >= 10 ? s[..10] : s, CultureInfo.InvariantCulture, out var d) => d,
        _ => null,
    };

    internal static int? ToInt(object? v) => v switch
    {
        null => null,
        int i => i,
        long l => (int)l,
        short sh => sh,
        double d when !double.IsNaN(d) => (int)d,
        float f when !float.IsNaN(f) => (int)f,
        string s when int.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out var i) => i,
        _ => null,
    };

    internal static decimal? ToDecimal(object? v)
    {
        decimal? d = v switch
        {
            null => null,
            decimal m => m,
            double x when double.IsFinite(x) && Math.Abs(x) < 1e9 => (decimal)x,
            float f when float.IsFinite(f) && Math.Abs(f) < 1e9f => (decimal)f,
            int i => i,
            long l => l,
            string s when decimal.TryParse(s, NumberStyles.Number, CultureInfo.InvariantCulture, out var p) => p,
            _ => null,
        };
        return d is null ? null : Math.Round(d.Value, 2, MidpointRounding.AwayFromZero);
    }

    internal static string? ToText(object? v)
    {
        var s = v?.ToString()?.Trim();
        return string.IsNullOrEmpty(s) ? null : s;
    }
}
