import fs from "fs";
import path from "path";

const outDir = path.join(process.cwd(), "out");

if (fs.existsSync(outDir)) {
  const nojekyllPath = path.join(outDir, ".nojekyll");
  fs.writeFileSync(nojekyllPath, "", "utf-8");
  console.log("✔ Created out/.nojekyll for GitHub Pages (_next support)");
} else {
  console.error("✖ out/ directory does not exist!");
  process.exit(1);
}
