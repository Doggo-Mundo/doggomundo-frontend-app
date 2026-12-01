import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { api, SERVER_ERROR_MESSAGE, UNREADABLE_ERROR_MESSAGE } from "./client";
import { server } from "@/test/msw-server";

const API = "http://localhost/api";
const DJANGO_500 =
  '<!doctype html><html lang="en"><head><title>Server Error (500)</title></head>' +
  "<body><h1>Server Error (500)</h1><p></p></body></html>";

async function failingBody(): Promise<unknown> {
  try {
    await api.get("/thing/");
  } catch (err) {
    return (err as { response: { data: unknown } }).response.data;
  }
  throw new Error("expected the request to fail");
}

describe("api client — error bodies", () => {
  it("replaces an HTML 500 page with a Spanish message", async () => {
    server.use(
      http.get(`${API}/thing/`, () =>
        new HttpResponse(DJANGO_500, {
          status: 500,
          headers: { "Content-Type": "text/html" },
        }),
      ),
    );
    expect(await failingBody()).toEqual({ detail: SERVER_ERROR_MESSAGE });
  });

  it("replaces a non-JSON 4xx body too", async () => {
    server.use(
      http.get(`${API}/thing/`, () =>
        new HttpResponse("Request Entity Too Large", { status: 413 }),
      ),
    );
    expect(await failingBody()).toEqual({ detail: UNREADABLE_ERROR_MESSAGE });
  });

  it("keeps JSON errors from the API untouched", async () => {
    server.use(
      http.get(`${API}/thing/`, () =>
        HttpResponse.json({ products: ["Agotado"] }, { status: 400 }),
      ),
    );
    expect(await failingBody()).toEqual({ products: ["Agotado"] });
  });

  it("keeps the backend's JSON 500 message", async () => {
    server.use(
      http.get(`${API}/thing/`, () =>
        HttpResponse.json({ detail: "Ocurrió un error inesperado." }, { status: 500 }),
      ),
    );
    expect(await failingBody()).toEqual({ detail: "Ocurrió un error inesperado." });
  });
});
