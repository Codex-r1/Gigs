import "./env";
import { closeDb } from "../src/lib/db";
import { seedSamples } from "../src/lib/services/demo";

seedSamples()
  .then((added) => console.log(added ? "Sample data added." : "Sample data already there."))
  .then(closeDb)
  .catch((e) => { console.error(e); process.exit(1); });
