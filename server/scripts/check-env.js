import "dotenv/config";
import { productionErrors } from "../config/production.js";

const errors = productionErrors(process.env);
if (errors.length) {
  console.error("Production configuration needs attention:");
  for (const problem of errors) console.error("- " + problem);
  process.exitCode = 1;
} else {
  console.log(
    "Configuration format passed. Check /api/health/ready for connectivity.",
  );
}
