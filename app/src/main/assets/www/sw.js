/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-a78cd035'], (function (workbox) { 'use strict';

  self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "offline.html",
    "revision": "80437c366b3e7de49a8cae9df6eab83b"
  }, {
    "url": "manifest.webmanifest",
    "revision": "695eb2c7769eba4d6c99c7f75cf07ecc"
  }, {
    "url": "logo.webp",
    "revision": "95ce2ec90d59e6ee3b6101e11a7594c6"
  }, {
    "url": "index.html",
    "revision": "b250f7b29ee3d9a2017b2e2d9c5a3aa9"
  }, {
    "url": "admin-manifest.webmanifest",
    "revision": "db99120b9fb77ca038d3265ddd60c270"
  }, {
    "url": "404.html",
    "revision": "f3a79b03c14c9e18b3ba74dfe989ef92"
  }, {
    "url": "assets/workbox-window.prod.es5-BBnX5xw4.js",
    "revision": null
  }, {
    "url": "assets/web-Cwd7sfsU.js",
    "revision": null
  }, {
    "url": "assets/index-CTg25TBt.css",
    "revision": null
  }, {
    "url": "assets/index-Bic5a0JP.js",
    "revision": null
  }, {
    "url": "icons/maskable-512.png",
    "revision": "5c9463f64b72ed12842bc35e11d653ad"
  }, {
    "url": "icons/icon-512.png",
    "revision": "53a29964501f94b4ceab1f5c2f9db3fc"
  }, {
    "url": "icons/icon-192.png",
    "revision": "6a970a1201b509e0baedcfaac706e4f0"
  }, {
    "url": "icons/apple-touch-icon.png",
    "revision": "84c56f2ac670cabb1505098239e86415"
  }, {
    "url": "logo.png",
    "revision": "50f805dc313129b5724777e3860b2f83"
  }, {
    "url": "404.html",
    "revision": "f3a79b03c14c9e18b3ba74dfe989ef92"
  }, {
    "url": "admin-manifest.webmanifest",
    "revision": "db99120b9fb77ca038d3265ddd60c270"
  }, {
    "url": "logo.png",
    "revision": "50f805dc313129b5724777e3860b2f83"
  }, {
    "url": "logo.webp",
    "revision": "95ce2ec90d59e6ee3b6101e11a7594c6"
  }, {
    "url": "manifest.json",
    "revision": "3e70085e279a6a068363218a7416b7eb"
  }, {
    "url": "manifest.webmanifest",
    "revision": "695eb2c7769eba4d6c99c7f75cf07ecc"
  }, {
    "url": "offline.html",
    "revision": "80437c366b3e7de49a8cae9df6eab83b"
  }, {
    "url": "icons/apple-touch-icon.png",
    "revision": "84c56f2ac670cabb1505098239e86415"
  }, {
    "url": "icons/icon-192.png",
    "revision": "6a970a1201b509e0baedcfaac706e4f0"
  }, {
    "url": "icons/icon-512.png",
    "revision": "53a29964501f94b4ceab1f5c2f9db3fc"
  }, {
    "url": "icons/maskable-512.png",
    "revision": "5c9463f64b72ed12842bc35e11d653ad"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html"), {
    denylist: [/^\/api\//, /^\/\.well-known\//]
  }));
  workbox.registerRoute(/\.(?:png|jpg|jpeg|webp|svg|woff2)$/i, new workbox.StaleWhileRevalidate({
    "cacheName": "arenora-static-assets",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 80,
      maxAgeSeconds: 2592000
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/(?:firestore\.googleapis\.com|.*cloudfunctions\.net)\/.*/i, new workbox.NetworkFirst({
    "cacheName": "arenora-live-api",
    "networkTimeoutSeconds": 8,
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 60,
      maxAgeSeconds: 3600
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 15,
      maxAgeSeconds: 31536000
    })]
  }), 'GET');

}));
