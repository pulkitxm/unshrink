import { rm } from "node:fs/promises";
import { Glob } from "bun";

const minifyCss = {
  name: "minify-css",
  setup(build: Bun.PluginBuilder): void {
    build.onLoad({ filter: /(styles|looks)\.ts$/ }, async ({ path }) => ({
      contents: (await Bun.file(path).text()).replace(/`\n[\s\S]*?\n`/, (css) =>
        css.replaceAll("\n", ""),
      ),
      loader: "ts",
    }));
  },
};

const lazyModules = {
  name: "lazy-modules",
  setup(build: Bun.PluginBuilder): void {
    build.onResolve({ filter: /^\.\/(viewer|gestures|extras)\.ts$/ }, ({ path, kind }) =>
      kind === "dynamic-import" ? { path: path.replace(".ts", ".js"), external: true } : undefined,
    );
  },
};

await rm("dist", { recursive: true, force: true });
for (const [entry, name] of [
  ["index", "unshrink"],
  ["viewer", "viewer"],
  ["gestures", "gestures"],
  ["extras", "extras"],
]) {
  const result = await Bun.build({
    entrypoints: [`src/${entry}.ts`],
    outdir: "dist",
    naming: `${name}.js`,
    target: "browser",
    format: "esm",
    minify: true,
    plugins: [minifyCss, lazyModules],
  });
  if (!result.success) {
    throw new AggregateError(result.logs, "Build failed");
  }
}
await Bun.$`bunx tsc -p tsconfig.build.json`;
for (const file of new Glob("*.d.ts").scanSync("dist")) {
  const types = Bun.file(`dist/${file}`);
  if (file === "index.d.ts" || file === "types.d.ts") {
    await Bun.write(types, (await types.text()).replaceAll('.ts"', '.js"'));
  } else {
    await types.delete();
  }
}
