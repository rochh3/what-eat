#!/usr/bin/env node
'use strict';

/**
 * Descarga las fotos de los platos con `photo: { wiki }` desde Wikipedia / Wikimedia Commons,
 * las convierte a WebP y actualiza server/dishes/photo-credits.json con autor y licencia.
 *
 *   npm run photos            # sólo las que faltan
 *   npm run photos -- ramen   # forzar platos concretos (ids separados por comas)
 *
 * Wikimedia limita la frecuencia de peticiones: el script espera entre platos.
 */

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { DISHES } = require('../server/dishes/catalog');

const OUT = path.join(__dirname, '..', 'public', 'img', 'dishes');
const CREDITS = path.join(__dirname, '..', 'server', 'dishes', 'photo-credits.json');
const HEADERS = { 'User-Agent': 'what-eat/2.0 (dish photo script)' };
const strip = (html) => String(html || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`${res.status} en ${url}`);
  return res.json();
}

(async () => {
  const only = process.argv[2] ? process.argv[2].split(',') : null;
  const credits = fs.existsSync(CREDITS) ? JSON.parse(fs.readFileSync(CREDITS, 'utf8')) : {};
  fs.mkdirSync(OUT, { recursive: true });

  for (const d of DISHES) {
    if (!d.photo.wiki) continue;
    if (only ? !only.includes(d.id) : credits[d.id] && fs.existsSync(path.join(OUT, `${d.id}.webp`))) continue;
    try {
      let file = d.photo.file;
      if (!file) {
        const lang = d.photo.lang || 'en';
        const page = await json(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=name&redirects=1&titles=${encodeURIComponent(d.photo.wiki)}`);
        file = Object.values(page.query.pages)[0].pageimage;
        if (!file) throw new Error('el artículo no tiene imagen principal');
      }
      const info = await json(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1100&titles=File:${encodeURIComponent(file)}`);
      const pg = Object.values(info.query.pages)[0];
      if (!pg.imageinfo) throw new Error(`la imagen no está en Commons: ${file}`);
      const ii = pg.imageinfo[0];
      const meta = ii.extmetadata;
      const buf = Buffer.from(await (await fetch(ii.thumburl, { headers: HEADERS })).arrayBuffer());
      await sharp(buf).resize(720, 828, { fit: 'cover' }).webp({ quality: 70 }).toFile(path.join(OUT, `${d.id}.webp`));
      await sharp(buf).resize(160, 160, { fit: 'cover' }).webp({ quality: 60 }).toFile(path.join(OUT, `${d.id}-thumb.webp`));
      credits[d.id] = {
        author: strip(meta.Artist && meta.Artist.value).slice(0, 80),
        license: strip(meta.LicenseShortName && meta.LicenseShortName.value),
        source: ii.descriptionurl,
        file,
      };
      console.log(`✔ ${d.id} ← ${file} (${credits[d.id].license})`);
    } catch (err) {
      console.log(`✖ ${d.id}: ${err.message}`);
    }
    await sleep(4000);
  }
  fs.writeFileSync(CREDITS, `${JSON.stringify(credits, null, 1)}\n`);
})();
