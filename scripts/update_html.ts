import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Page } from 'cheerio_cms';
import { format } from 'prettier';

const TEMPLATE_URL = 'https://versatiles.org/tools.html';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));

const response = await fetch(TEMPLATE_URL);
if (!response.ok) {
	throw new Error(`Failed to fetch ${TEMPLATE_URL}: ${response.status} ${response.statusText}`);
}

const page = new Page(await response.text());

page.setBaseUrl('https://versatiles.org/tools/');

// Title, description, canonical URL and social tags are set per page (see
// PageMeta.svelte). Keeping the template's copies would duplicate them, and
// crawlers use the first.
page.removeMetadata();

page.addHead('%sveltekit.head%').setContent('%sveltekit.body%').removeMainClass('markdown-body');

writeFileSync(
	'src/app.html',
	await format(page.render(), { parser: 'html', printWidth: 120, useTabs: true, tabWidth: 3 })
);
