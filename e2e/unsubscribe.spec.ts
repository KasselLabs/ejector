import { expect, test } from "@playwright/test";

for (const locale of ["en", "pt-BR"]) {
  test(`legacy unsubscribe link requests confirmation in ${locale}`, async ({
    page,
  }) => {
    const operations: { query: string; variables: unknown }[] = [];
    await page.addInitScript((language) => {
      localStorage.setItem("ejector-locale", language);
    }, locale);
    await page.route("**/payment/ejector/**", (route) =>
      route.fulfill({ json: { paid: false } }),
    );
    await page.route("**/graphql", (route) => {
      operations.push(route.request().postDataJSON());
      return route.fulfill({
        json: { data: { requestNewsletterUnsubscribeLink: true } },
      });
    });
    await page.goto("/unsubscribe?email=reader%2Bnews%40example.com");
    await expect(page.getByRole("textbox")).toHaveValue(
      "reader+news@example.com",
    );
    await expect(page).toHaveURL(/\/unsubscribe$/);
    expect(operations).toEqual([]);
    await page
      .getByRole("button", {
        name: locale === "pt-BR" ? "Enviar link por e-mail" : "Email me a link",
      })
      .click();
    await expect(page.getByRole("status")).toHaveText(
      locale === "pt-BR"
        ? "Abra o link que enviamos por e-mail para concluir o cancelamento."
        : "Check your inbox and open the link to finish unsubscribing.",
    );
    expect(operations).toHaveLength(1);
    expect(operations[0].query).toContain("requestNewsletterUnsubscribeLink");
    expect(operations[0].variables).toEqual({
      email: "reader+news@example.com",
    });
  });
}
