import { fn, literal } from 'sequelize';

/** How many rows of `Model` have each of `ids` in `field` (plus an optional where), as a Map id → count. */
export async function countBy(Model, field, ids, where = {}) {
  if (ids.length === 0) return new Map();
  const rows = await Model.findAll({
    attributes: [field, [fn('COUNT', literal('*')), 'count']],
    where: { ...where, [field]: ids },
    group: [field],
    raw: true,
  });
  return new Map(rows.map((row) => [row[field], Number(row.count)]));
}
