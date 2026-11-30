const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  module._compile(outputText, filename);
};

const { requestWalkingRoute } = require('../src/services/routing/openRouteService.ts');

test('종료된 ORS 주소 대신 HeiGIT 주소로 보행 경로를 조회한다', async (t) => {
  const coordinates = [[126.978, 37.5665], [126.984, 37.57]];
  const previousKey = process.env.EXPO_PUBLIC_ORS_API_KEY;
  process.env.EXPO_PUBLIC_ORS_API_KEY = 'test-ors-key';
  t.after(() => {
    if (previousKey === undefined) delete process.env.EXPO_PUBLIC_ORS_API_KEY;
    else process.env.EXPO_PUBLIC_ORS_API_KEY = previousKey;
  });
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url === 'https://api.openrouteservice.org/v2/directions/foot-walking/geojson') {
      return new Response('Deprecated HeiGIT API URL', { status: 410 });
    }
    assert.equal(url, 'https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'test-ors-key');
    assert.deepEqual(JSON.parse(options.body).coordinates, coordinates);
    return Response.json({
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        geometry: { type: 'LineString', coordinates },
        properties: { summary: { distance: 720, duration: 520 } },
      }],
    });
  });

  const result = await requestWalkingRoute({ coordinates });

  assert.deepEqual(result.features[0].geometry.coordinates, coordinates);
  assert.equal(result.features[0].properties.summary.distance, 720);
});
