using Npgsql;
using NpgsqlTypes;

namespace HargaBarang.Worker.Data;

/// <summary>Writes a run's results to schema harga_barang: COPY into staging, then apply_import().</summary>
public sealed class PriceStore(NpgsqlDataSource ds)
{
    public async Task<DateOnly?> GetLastImportedDateAsync(CancellationToken ct = default)
    {
        await using var cmd = ds.CreateCommand("select max(date) from harga_barang.national_daily");
        var v = await cmd.ExecuteScalarAsync(ct);
        return v is DateOnly d ? d : v is DateTime dt ? DateOnly.FromDateTime(dt) : null;
    }

    public async Task<long> StartRunAsync(CancellationToken ct = default)
    {
        await using var cmd = ds.CreateCommand(
            "insert into harga_barang.import_runs (status) values ('running') returning id");
        return (long)(await cmd.ExecuteScalarAsync(ct))!;
    }

    public async Task FinishRunAsync(long id, string status, string monthsRead, DateOnly? lastDataDate, long rowsRead,
        string? message, CancellationToken ct = default)
    {
        await using var cmd = ds.CreateCommand("""
            update harga_barang.import_runs
               set finished_at = now(), status = $2, months_read = $3, last_data_date = $4, rows_read = $5, message = $6
             where id = $1
            """);
        cmd.Parameters.Add(new NpgsqlParameter { Value = id });
        cmd.Parameters.Add(new NpgsqlParameter { Value = status });
        cmd.Parameters.Add(new NpgsqlParameter { Value = monthsRead });
        cmd.Parameters.Add(new NpgsqlParameter { Value = (object?)lastDataDate ?? DBNull.Value, NpgsqlDbType = NpgsqlDbType.Date });
        cmd.Parameters.Add(new NpgsqlParameter { Value = rowsRead });
        cmd.Parameters.Add(new NpgsqlParameter { Value = (object?)message ?? DBNull.Value, NpgsqlDbType = NpgsqlDbType.Text });
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task WriteAsync(IReadOnlyList<ItemLookup> items, IReadOnlyList<PremiseLookup> premises,
        AggregateResult r, DateOnly today, CancellationToken ct = default)
    {
        await using var conn = await ds.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        // Staging may hold leftovers from a crashed run.
        await Exec(conn, "truncate harga_barang.stg_items, harga_barang.stg_premises, harga_barang.stg_latest, " +
                         "harga_barang.stg_national, harga_barang.stg_state_weekly, harga_barang.stg_district_monthly", ct);

        await Copy(conn, "harga_barang.stg_items (item_code, name, unit, item_group, item_category)", items, async (w, x) =>
        {
            await w.WriteAsync(x.ItemCode, NpgsqlDbType.Integer, ct);
            await w.WriteAsync(x.Name, NpgsqlDbType.Text, ct);
            await WriteText(w, x.Unit, ct);
            await WriteText(w, x.ItemGroup, ct);
            await WriteText(w, x.ItemCategory, ct);
        }, ct);

        await Copy(conn, "harga_barang.stg_premises (premise_code, name, address, premise_type, state, district)", premises, async (w, x) =>
        {
            await w.WriteAsync(x.PremiseCode, NpgsqlDbType.Integer, ct);
            await w.WriteAsync(x.Name, NpgsqlDbType.Text, ct);
            await WriteText(w, x.Address, ct);
            await WriteText(w, x.PremiseType, ct);
            await WriteText(w, x.State, ct);
            await WriteText(w, x.District, ct);
        }, ct);

        await Copy(conn, "harga_barang.stg_latest (item_code, premise_code, price, price_date)", r.Latest, async (w, x) =>
        {
            await w.WriteAsync(x.ItemCode, NpgsqlDbType.Integer, ct);
            await w.WriteAsync(x.PremiseCode, NpgsqlDbType.Integer, ct);
            await w.WriteAsync(x.Price, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.PriceDate, NpgsqlDbType.Date, ct);
        }, ct);

        await Copy(conn, "harga_barang.stg_national (item_code, date, avg, min, max, median, n)", r.National, async (w, x) =>
        {
            await w.WriteAsync(x.ItemCode, NpgsqlDbType.Integer, ct);
            await w.WriteAsync(x.Date, NpgsqlDbType.Date, ct);
            await w.WriteAsync(x.Avg, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.Min, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.Max, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.Median, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.N, NpgsqlDbType.Integer, ct);
        }, ct);

        await Copy(conn, "harga_barang.stg_state_weekly (item_code, state, week_start, avg, min, max, n)", r.StateWeekly, async (w, x) =>
        {
            await w.WriteAsync(x.ItemCode, NpgsqlDbType.Integer, ct);
            await w.WriteAsync(x.State, NpgsqlDbType.Text, ct);
            await w.WriteAsync(x.WeekStart, NpgsqlDbType.Date, ct);
            await w.WriteAsync(x.Avg, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.Min, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.Max, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.N, NpgsqlDbType.Integer, ct);
        }, ct);

        await Copy(conn, "harga_barang.stg_district_monthly (item_code, state, district, month, avg, min, max, n)", r.DistrictMonthly, async (w, x) =>
        {
            await w.WriteAsync(x.ItemCode, NpgsqlDbType.Integer, ct);
            await w.WriteAsync(x.State, NpgsqlDbType.Text, ct);
            await w.WriteAsync(x.District, NpgsqlDbType.Text, ct);
            await w.WriteAsync(x.Month, NpgsqlDbType.Date, ct);
            await w.WriteAsync(x.Avg, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.Min, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.Max, NpgsqlDbType.Numeric, ct);
            await w.WriteAsync(x.N, NpgsqlDbType.Integer, ct);
        }, ct);

        await using (var apply = new NpgsqlCommand("select harga_barang.apply_import($1)", conn, tx))
        {
            apply.Parameters.Add(new NpgsqlParameter { Value = today, NpgsqlDbType = NpgsqlDbType.Date });
            apply.CommandTimeout = 600;
            await apply.ExecuteNonQueryAsync(ct);
        }

        await tx.CommitAsync(ct);
    }

    private static async Task Exec(NpgsqlConnection conn, string sql, CancellationToken ct)
    {
        await using var cmd = new NpgsqlCommand(sql, conn);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    private static async Task Copy<T>(NpgsqlConnection conn, string target, IEnumerable<T> rows,
        Func<NpgsqlBinaryImporter, T, Task> write, CancellationToken ct)
    {
        await using var importer = await conn.BeginBinaryImportAsync($"copy {target} from stdin (format binary)", ct);
        foreach (var row in rows)
        {
            await importer.StartRowAsync(ct);
            await write(importer, row);
        }
        await importer.CompleteAsync(ct);
    }

    private static Task WriteText(NpgsqlBinaryImporter w, string? value, CancellationToken ct) =>
        value is null ? w.WriteNullAsync(ct) : w.WriteAsync(value, NpgsqlDbType.Text, ct);
}
