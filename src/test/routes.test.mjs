import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { PassThrough } from "node:stream";
import React from "react";
import { renderToPipeableStream } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

let vite;
let App;

before(async () => {
  process.env.VITE_SUPABASE_URL ??= "https://route-test.supabase.co";
  process.env.VITE_SUPABASE_ANON_KEY ??= "route-test-public-key";

  vite = await createServer({
    configFile: "vite.config.ts",
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });

  for (const path of [
    "/src/pages/Checkout.tsx",
    "/src/pages/Admin.tsx",
    "/src/pages/InstituteHome.tsx",
    "/src/pages/NotFound.tsx",
  ]) {
    await vite.ssrLoadModule(path);
  }

  App = (await vite.ssrLoadModule("/src/App.tsx")).default;
});

after(async () => {
  await vite?.close();
});

function renderRoute(path) {
  return new Promise((resolve, reject) => {
    const stream = new PassThrough();
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    stream.on("error", reject);

    const renderer = renderToPipeableStream(
      React.createElement(
        MemoryRouter,
        { initialEntries: [path] },
        React.createElement(App),
      ),
      {
        onAllReady() {
          renderer.pipe(stream);
        },
        onError: reject,
      },
    );
  });
}

describe("store routes and navigation", () => {
  it("renders the product home with a direct checkout link and price", async () => {
    const html = await renderRoute("/");
    assert.match(html, /Intimus/);
    assert.match(html, /R\$ 69,90/);
    assert.match(html, /href="\/checkout"[^>]*>Comprar por R\$ 69,90/);
    assert.match(html, /alt="Capa do livro Intimus, de Evanio Vale"/);
    assert.match(html, /src="[^"]*intimus\.(jpeg|[a-zA-Z0-9]+)"/);
  });

  it("renders checkout fields and a working return-to-store link", async () => {
    const html = await renderRoute("/checkout");
    assert.match(html, /Finalização do pedido/);
    assert.match(html, /aria-label="Intimus — voltar para a loja"/);
    assert.match(html, /href="\/"/);
    assert.match(html, /CPF/);
  });

  it("keeps the admin login reachable with a way back to the store", async () => {
    const html = await renderRoute("/admin");
    assert.match(html, /Verificando acesso/);
    assert.match(html, /href="\/"[^>]*>Voltar para a loja/);
  });

  it("preserves the existing institute site and provides a not-found route", async () => {
    assert.match(await renderRoute("/instituto"), /Instituto Acesso Global/);
    assert.match(await renderRoute("/not-a-store-route"), /Página não encontrada/);
  });
});
