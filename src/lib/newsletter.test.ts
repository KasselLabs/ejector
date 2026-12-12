import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import {
  subscribeNewsletter,
  requestNewsletterUnsubscribeLink,
} from "./newsletter";

describe("subscribeNewsletter", () => {
  it("posts a subscribeNewsletter mutation with email/source/language", async () => {
    let capturedBody: {
      query: string;
      variables: Record<string, unknown>;
    } | null = null;
    server.use(
      http.post("*/graphql", async ({ request }) => {
        capturedBody = (await request.json()) as typeof capturedBody;
        return HttpResponse.json({
          data: { subscribeNewsletter: { id: "1" } },
        });
      }),
    );

    await expect(
      subscribeNewsletter("test@example.com", "en"),
    ).resolves.toBeUndefined();

    expect(capturedBody).not.toBeNull();
    expect(capturedBody!.query).toContain("subscribeNewsletter");
    expect(capturedBody!.variables).toEqual({
      input: { email: "test@example.com", source: "ejector", language: "en" },
    });
  });

  it("rejects when the GraphQL response contains errors", async () => {
    server.use(
      http.post("*/graphql", () =>
        HttpResponse.json({
          errors: [{ message: "Email already subscribed" }],
        }),
      ),
    );

    await expect(subscribeNewsletter("test@example.com", "en")).rejects.toThrow(
      "Email already subscribed",
    );
  });

  it("rejects on HTTP error", async () => {
    server.use(
      http.post("*/graphql", () => HttpResponse.json({}, { status: 500 })),
    );

    await expect(subscribeNewsletter("test@example.com", "en")).rejects.toThrow(
      "GraphQL HTTP 500",
    );
  });
});

describe("requestNewsletterUnsubscribeLink", () => {
  it("requests a confirmation link for the submitted address", async () => {
    let capturedBody: {
      query: string;
      variables: Record<string, unknown>;
    } | null = null;
    server.use(
      http.post("*/graphql", async ({ request }) => {
        capturedBody = (await request.json()) as typeof capturedBody;
        return HttpResponse.json({
          data: { requestNewsletterUnsubscribeLink: true },
        });
      }),
    );

    await expect(
      requestNewsletterUnsubscribeLink("test@example.com"),
    ).resolves.toBeUndefined();

    expect(capturedBody).not.toBeNull();
    expect(capturedBody!.query).toContain(
      "requestNewsletterUnsubscribeLink(email: $email)",
    );
    expect(capturedBody!.query).not.toContain("unsubscribeNewsletter(");
    expect(capturedBody!.variables).toEqual({
      email: "test@example.com",
    });
  });

  it("rejects when the GraphQL response contains errors", async () => {
    server.use(
      http.post("*/graphql", () =>
        HttpResponse.json({ errors: [{ message: "Not subscribed" }] }),
      ),
    );

    await expect(
      requestNewsletterUnsubscribeLink("test@example.com"),
    ).rejects.toThrow("Not subscribed");
  });

  it("treats a missing confirmation as a failed request", async () => {
    server.use(http.post("*/graphql", () => HttpResponse.json({ data: null })));
    await expect(
      requestNewsletterUnsubscribeLink("test@example.com"),
    ).rejects.toThrow();
  });
});
