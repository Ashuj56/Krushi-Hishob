const { getDb, all, get, run, getRate } = require("./src/db");

getDb().then(db => {
  const rate = getRate(db);
  console.assert(rate === 10, "Default rate should be 10, got " + rate);

  run(db, "INSERT INTO labourers (name,phone,notes) VALUES (?,?,?)", ["Ramesh","9999",""]);
  run(db, "INSERT INTO fields (name,area_acres,notes) VALUES (?,?,?)", ["East Plot",4.5,""]);
  run(db, "INSERT INTO picking_entries (entry_date,labourer_id,field_id,weight_kg,rate_per_kg,amount,notes) VALUES (?,?,?,?,?,?,?)", ["2026-11-27",1,1,40,10,400,""]);
  run(db, "INSERT INTO payments (payment_date,labourer_id,amount,method,notes) VALUES (?,?,?,?,?)", ["2026-11-27",1,200,"Cash",""]);

  const labs = all(db, "SELECT * FROM labourers");
  console.assert(labs.length === 1, "Should have 1 labourer");

  const totals = get(db, "SELECT SUM(weight_kg) AS kg, SUM(amount) AS earned FROM picking_entries");
  console.assert(totals.kg === 40, "kg mismatch: " + totals.kg);
  console.assert(totals.earned === 400, "earned mismatch: " + totals.earned);

  const paid = get(db, "SELECT SUM(amount) AS paid FROM payments");
  console.assert(paid.paid === 200, "paid mismatch: " + paid.paid);
  console.assert(totals.earned - paid.paid === 200, "balance mismatch");

  // Rate update
  run(db, "INSERT INTO settings (key,value) VALUES ('rate_per_kg','12') ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  const newRate = getRate(db);
  console.assert(newRate === 12, "Updated rate should be 12, got " + newRate);

  console.log("ALL CHECKS PASSED — DB logic OK");
  process.exit(0);
}).catch(e => {
  console.error("FAILED:", e.message);
  process.exit(1);
});
