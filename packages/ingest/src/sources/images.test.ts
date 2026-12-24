import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type FetchJson, resolveImage } from './images';

const COMMONS_API = 'commons.wikimedia.org/w/api.php';
const WIKIDATA_API = 'www.wikidata.org/w/api.php';
const MAPILLARY_API = 'graph.mapillary.com/images';

// A fake fetchJson that answers from a URL->payload table and records calls.
function stub(routes: { match: string; reply: unknown }[]) {
  const calls: string[] = [];
  const fetchJson: FetchJson = async (url) => {
    calls.push(url);
    const route = routes.find((r) => url.includes(r.match));
    if (!route) throw new Error(`404 (${url})`);
    if (route.reply instanceof Error) throw route.reply;
    return route.reply;
  };
  return { fetchJson, calls };
}

const commonsOk = {
  match: COMMONS_API,
  reply: {
    query: {
      pages: {
        '1': {
          imageinfo: [
            {
              extmetadata: {
                LicenseShortName: { value: 'CC BY-SA 4.0' },
                Artist: { value: '<a href="#">Jane Doe</a>' },
              },
            },
          ],
        },
      },
    },
  },
};

const base = { lng: -0.187, lat: 5.6037 };

describe('resolveImage', () => {
  test('resolves a wikimedia_commons file with its licence and author', async () => {
    const { fetchJson, calls } = stub([commonsOk]);
    const image = await resolveImage({ ...base, wikimediaCommons: 'File:Elmina Castle.jpg' }, { fetchJson });

    assert.equal(image?.source, 'wikimedia');
    assert.equal(image?.license, 'CC BY-SA 4.0');
    assert.equal(image?.attribution, 'Jane Doe / Wikimedia Commons');
    assert.match(image?.url ?? '', /Special:FilePath\/Elmina%20Castle\.jpg/);
    assert.equal(image?.ref, 'File:Elmina Castle.jpg');
    assert.equal(calls.length, 1);
  });

  test('falls back to Wikidata P18 when there is no commons tag', async () => {
    const { fetchJson } = stub([
      {
        match: WIKIDATA_API,
        reply: { claims: { P18: [{ mainsnak: { datavalue: { value: 'Fort.jpg' } } }] } },
      },
      {
        match: COMMONS_API,
        reply: {
          query: {
            pages: { '1': { imageinfo: [{ extmetadata: { LicenseShortName: { value: 'CC BY 4.0' } } }] } },
          },
        },
      },
    ]);
    const image = await resolveImage({ ...base, wikidata: 'Q12345' }, { fetchJson });

    assert.equal(image?.source, 'wikidata');
    assert.equal(image?.license, 'CC BY 4.0');
    assert.equal(image?.ref, 'Q12345');
  });

  test('skips a Commons file that has no licence metadata', async () => {
    const { fetchJson } = stub([
      { match: COMMONS_API, reply: { query: { pages: { '1': { imageinfo: [{ extmetadata: {} }] } } } } },
    ]);
    const image = await resolveImage({ ...base, wikimediaCommons: 'Mystery.jpg' }, { fetchJson });
    assert.equal(image, null);
  });

  test('ignores a wikimedia_commons Category value (not a file)', async () => {
    const { fetchJson, calls } = stub([{ match: MAPILLARY_API, reply: { data: [] } }]);
    const image = await resolveImage(
      { ...base, wikimediaCommons: 'Category:Churches in Accra' },
      { fetchJson },
    );
    assert.equal(image, null);
    // No Commons lookup for a category.
    assert.equal(
      calls.some((c) => c.includes(COMMONS_API)),
      false,
    );
  });

  test('uses a direct OSM image URL but refuses a Street View link', async () => {
    const { fetchJson } = stub([]);
    const ok = await resolveImage({ ...base, imageTag: 'https://example.org/photo.jpg' }, { fetchJson });
    assert.equal(ok?.source, 'osm');
    assert.equal(ok?.license, null);

    const blocked = await resolveImage(
      { ...base, imageTag: 'https://maps.google.com/streetview?x=1' },
      { fetchJson },
    );
    assert.equal(blocked, null);
  });

  test('falls back to Mapillary when a token is given and nothing else matched', async () => {
    const { fetchJson } = stub([
      {
        match: MAPILLARY_API,
        reply: { data: [{ id: '42', thumb_1024_url: 'https://images.mapillary.com/42.jpg' }] },
      },
    ]);
    const image = await resolveImage(base, { fetchJson, mapillaryToken: 'MLY|x|y' });

    assert.equal(image?.source, 'mapillary');
    assert.equal(image?.license, 'CC-BY-SA-4.0');
    assert.equal(image?.attribution, 'Mapillary');
    assert.equal(image?.ref, '42');
  });

  test('returns null when there is nothing to resolve from', async () => {
    const { fetchJson } = stub([]);
    assert.equal(await resolveImage(base, { fetchJson }), null);
  });
});
