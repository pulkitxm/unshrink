import { highlight, type Page } from "./shell.ts";

const readme = await Bun.file(`${import.meta.dir}/../README.md`).text();

export async function docs(): Promise<Page> {
  const source = readme.slice(readme.indexOf("\n## Install"), readme.indexOf("\n## Benchmarks"));
  const blocks: string[] = [];
  const markdown = source.replace(/```(\w+)\n([\s\S]*?)\n```/g, (_, lang: string, code: string) => {
    blocks.push(`${lang}\n${code}`);
    return `<div data-block="${blocks.length - 1}"></div>`;
  });
  const drawn = await Promise.all(
    blocks.map((block) => {
      const end = block.indexOf("\n");
      return highlight(block.slice(end + 1), block.slice(0, end));
    }),
  );
  const html = Bun.markdown
    .html(markdown, { headings: { ids: true } })
    .replace(
      /<div data-block="(\d+)"><\/div>/g,
      (_, at: string) =>
        `<div class="panel snippet"><div id="code-${at}">${drawn[Number(at)]}</div><button class="copy" type="button" data-copy="#code-${at}">Copy</button></div>`,
    )
    .replaceAll("<th></th>", "<th>What it does</th>")
    .replaceAll(
      "<table>",
      '<div class="scroll" tabindex="0" role="region" aria-label="Table"><table>',
    )
    .replaceAll("</table>", "</table></div>");
  const contents = [...html.matchAll(/<h([23]) id="([^"]+)">(.*?)<\/h\1>/g)]
    .map(([, level, id, text]) => `<a class="level-${level}" href="#${id}">${text}</a>`)
    .join("");
  return {
    path: "/docs/",
    title: "unshrink docs: setup, options, methods and styling",
    description:
      "How to add unshrink to a page, every option with its default, the methods of the viewer, colours, keys and browsers.",
    body: `<div class="wrap docs">
<nav class="contents" aria-label="On this page">${contents}</nav>
<div class="prose">
<h1>Docs</h1>
<p class="lead">Everything unshrink can do, on one page. To see an option before you read about it, try <a href="/playground/">the playground</a>.</p>
${html}
</div>
</div>`,
  };
}
