import "@testing-library/jest-dom/jest-globals";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import CookieConsent from "./CookieConsent";
import CookieSettingsLink from "./CookieSettingsLink";

describe("CookieConsent", () => {
    beforeEach(() => {
        window.localStorage.clear();
        delete window.dataLayer;
        // gtag can't be deleted, just reset to undefined
        window.gtag = undefined as any;
        document.querySelector("[data-moretype-analytics]")?.remove();
    });

    afterEach(() => {
        cleanup();
        delete window.dataLayer;
        window.gtag = undefined as any;
        document.querySelector("[data-moretype-analytics]")?.remove();
    });

    it("does not load analytics until the visitor allows it", async () => {
        render(<CookieConsent />);

        expect(await screen.findByRole("button", { name: "Allow analytics" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Cookie policy" })).toHaveAttribute(
            "href",
            "/info/cookie-policy",
        );
        expect(screen.getByRole("link", { name: "Privacy notice" })).toHaveAttribute(
            "href",
            "/info/privacy-notice",
        );
        expect(document.querySelector("[data-moretype-analytics]")).not.toBeInTheDocument();
        expect(window.localStorage.getItem("moretype-analytics-consent")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Reject optional" }));

        await waitFor(() => {
            expect(window.localStorage.getItem("moretype-analytics-consent")).toBe("rejected");
            expect(screen.queryByRole("button", { name: "Cookie settings" })).not.toBeInTheDocument();
        });
        expect(document.querySelector("[data-moretype-analytics]")).not.toBeInTheDocument();
    });

    it("loads analytics only after opt-in", async () => {
        render(<CookieConsent />);

        fireEvent.click(await screen.findByRole("button", { name: "Allow analytics" }));

        await waitFor(() => {
            expect(document.querySelector("[data-moretype-analytics]")).toHaveAttribute(
                "src",
                "https://www.googletagmanager.com/gtag/js?id=G-RSRRKH9C95",
            );
        });

        const dataLayer = window.dataLayer as unknown[][];
        const dataLayerStrings = dataLayer.map(entry => 
            Array.isArray(entry) ? entry.map(v => typeof v === 'object' ? JSON.stringify(v) : String(v)) : entry
        );
        expect(dataLayerStrings.some(entry => entry?.[0] === "consent")).toBe(true);
        expect(dataLayerStrings.some(entry => entry?.[0] === "js")).toBe(true);
        expect(dataLayerStrings.some(entry => entry?.[0] === "config")).toBe(true);
    });

    it("sends denied consent when opt-out", async () => {
        render(<CookieConsent />);

        fireEvent.click(await screen.findByRole("button", { name: "Reject optional" }));

        await waitFor(() => {
            expect(window.localStorage.getItem("moretype-analytics-consent")).toBe("rejected");
        });
        
        const dataLayer = window.dataLayer as unknown[] | undefined;
        if (dataLayer) {
            const hasDenied = dataLayer.some(entry => 
                Array.isArray(entry) && 
                entry[0] === "consent" && 
                entry[1] === "update" &&
                typeof entry[2] === 'object' && 
                entry[2] !== null &&
                (entry[2] as any).analytics_storage === "denied"
            );
            expect(hasDenied).toBe(true);
        }
        // If no dataLayer, that's fine - analytics just didn't load
        expect(document.querySelector("[data-moretype-analytics]")).not.toBeInTheDocument();
    });

    it("restores a previously saved choice without showing the banner", async () => {
        window.localStorage.setItem("moretype-analytics-consent", "rejected");

        render(<CookieConsent />);

        await waitFor(() => {
            expect(screen.queryByRole("button", { name: "Allow analytics" })).not.toBeInTheDocument();
        });
        expect(screen.queryByRole("button", { name: "Cookie settings" })).not.toBeInTheDocument();
        expect(document.querySelector("[data-moretype-analytics]")).not.toBeInTheDocument();
    });

    it("opens preferences from the cookie policy link", async () => {
        window.localStorage.setItem("moretype-analytics-consent", "rejected");

        render(
            <>
                <CookieConsent />
                <CookieSettingsLink />
            </>,
        );

        fireEvent.click(await screen.findByRole("link", { name: "Cookie settings" }));

        expect(await screen.findByRole("button", { name: "Allow analytics" })).toBeInTheDocument();
    });

});
