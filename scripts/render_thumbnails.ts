// Renders the thumbnails of the map options in the setup server tool. They all
// show the same place, so that the difference between the maps stands out. Run
// this again when the VersaTiles style changes noticeably. It needs network
// access, because it draws the maps with tiles from tiles.versatiles.org.
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import type { KeyMap } from '../src/routes/setup_server/options';

const TILE_SERVER = 'https://tiles.versatiles.org';
// The page needs an http(s) origin to load modules and workers. Requests to this
// one never leave the browser; they are answered from node_modules.
const ORIGIN = 'http://thumbnails.localhost';
const NODE_MODULES = new URL('../node_modules/', import.meta.url);
const OUTPUT = fileURLToPath(new URL('../static/images/maps/', import.meta.url));

// Innsbruck: a town in a valley with fields, between forests and bare mountains
const VIEW = { center: [11.4, 47.265], zoom: 10.3 };
// Twice the size in the form, so that the labels don't cover the map
const SIZE = { width: 240, height: 160 };

// The add-ons are drawn on OpenStreetMap, as the frontends do.
const STYLES: Record<KeyMap, string> = {
	'osm-vector': `osm({ urls })`,
	'satellite-raster': `satellite({ urls, osmOverlay: false })`,
	'elevation-raster': `osm({ urls, features: { hillshade: { exaggeration: 0.5 } } })`,
	'landcover-vector': `osm({ urls, features: { landcover: true } })`
};

const html = (style: string) => `<!doctype html>
<link rel="stylesheet" href="/maplibre-gl/dist/maplibre-gl.css">
<style>body { margin: 0 } #map { width: 100vw; height: 100vh }</style>
<div id="map"></div>
<script type="module">
	import { Map } from '/maplibre-gl/dist/maplibre-gl.mjs';
	import { inlineSources, osm, satellite } from '/@versatiles/style/dist/index.js';
	const urls = { base: '${TILE_SERVER}' };
	const map = new Map({
		container: 'map',
		style: await inlineSources(${style}),
		attributionControl: false,
		fadeDuration: 0,
		...${JSON.stringify(VIEW)}
	});
	map.on('error', ({ error }) => { throw error; });
	map.once('idle', () => { document.title = 'ready'; });
</script>`;

const CONTENT_TYPES: Record<string, string> = {
	css: 'text/css',
	js: 'text/javascript',
	mjs: 'text/javascript'
};

mkdirSync(OUTPUT, { recursive: true });
const browser = await chromium.launch();
try {
	for (const [key, style] of Object.entries(STYLES)) {
		const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1.5 });
		const failed = new Promise<never>((_, reject) => page.once('pageerror', reject));

		await page.route(`${ORIGIN}/**`, async (route) => {
			const path = new URL(route.request().url()).pathname;
			if (path === '/') return route.fulfill({ contentType: 'text/html', body: html(style) });
			const contentType = CONTENT_TYPES[path.split('.').pop()!];
			if (!contentType) return route.fulfill({ status: 404 });
			return route.fulfill({
				contentType,
				body: await readFile(new URL('.' + path, NODE_MODULES))
			});
		});

		await page.goto(ORIGIN);
		await Promise.race([
			page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 60_000 }),
			failed
		]);
		await page.screenshot({ path: `${OUTPUT}${key}.jpg`, type: 'jpeg', quality: 80 });
		await page.close();
		console.log(`Rendered ${key}.jpg`);
	}
} finally {
	await browser.close();
}
