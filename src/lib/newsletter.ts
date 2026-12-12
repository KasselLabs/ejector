import { adminGraphqlUrl } from "@/lib/config";

async function graphqlRequest(
  query: string,
  variables: Record<string, unknown>,
): Promise<Record<string, unknown> | undefined> {
  const res = await fetch(adminGraphqlUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GraphQL HTTP ${res.status}`);
  const body = (await res.json()) as {
    data?: Record<string, unknown>;
    errors?: { message: string }[];
  };
  if (body.errors?.length) throw new Error(body.errors[0].message);
  return body.data;
}

export async function subscribeNewsletter(
  email: string,
  language: string,
): Promise<void> {
  await graphqlRequest(
    `mutation ($input: SubscribeNewsletterInput!) {
      subscribeNewsletter(input: $input) { id }
    }`,
    { input: { email, source: "ejector", language } },
  );
}

export async function requestNewsletterUnsubscribeLink(
  email: string,
): Promise<void> {
  const data = await graphqlRequest(
    `mutation RequestNewsletterUnsubscribeLink($email: String!) {
      requestNewsletterUnsubscribeLink(email: $email)
    }`,
    { email },
  );
  if (data?.requestNewsletterUnsubscribeLink !== true) {
    throw new Error("The unsubscribe link request was not confirmed.");
  }
}
