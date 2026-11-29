import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { pickedToRows, planIntake, quickRowError, quickRowsToImport } from "@/lib/customerIntake";
import { safeAnalyticsMeta } from "@/lib/analyticsPrivacy";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), rows: [] as Array<{ email: string | null; phone: string | null }>, track: vi.fn() }));
vi.mock("@/lib/track", () => ({ track: mocks.track }));
vi.mock("@/lib/reportFailure", () => ({ reportFailure: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ limit: async () => ({ data: mocks.rows, error: null }) }) }),
      insert: async (rows: Array<{ email: string; phone: string | null }>) => { mocks.insert(rows); mocks.rows.push(...rows.map(r => ({ email: r.email, phone: r.phone }))); return { error: null }; },
    }),
  },
}));
import CustomerIntake from "@/components/dashboard/CustomerIntake";

beforeEach(() => { mocks.rows.length = 0; mocks.insert.mockClear(); mocks.track.mockClear(); });

describe("quick add rules", () => {
  it("ignores empty rows and requires an email per filled row", () => {
    const r = quickRowsToImport([{ name: "Dana", email: "dana@x.co" }, { name: "", email: "" }, { name: "Mike", email: "" }]);
    expect(r.contacts.map(c => c.email)).toEqual(["dana@x.co"]);
    expect(r.errors).toEqual([{ line: 3, reason: "Add an email for this customer." }]);
    expect(quickRowError({ name: "", email: "" })).toBeNull();
    expect(quickRowError({ name: "A", email: "nope" })).toMatch(/does not look right/);
  });
  it("keeps an optional phone and dedupes through the same plan as paste", () => {
    const r = quickRowsToImport([{ name: "Dana", email: "Dana@x.co", phone: "555-1234" }, { name: "D2", email: "dana@x.co" }]);
    expect(r.contacts).toEqual([{ name: "Dana", email: "dana@x.co", phone: "555-1234", sourceLine: 1 }]);
    expect(r.duplicates).toBe(1);
    expect(planIntake(r, [{ email: "dana@x.co" }], Infinity).skipped.alreadyOnList).toBe(1);
    expect(planIntake(quickRowsToImport([{ name: "A", email: "a@x.co" }, { name: "B", email: "b@x.co" }]), [], 1).skipped.overLimit).toBe(1);
  });
  it("maps picked contacts to first name and email", () => {
    expect(pickedToRows([{ name: ["Dana Smith"], email: ["dana@x.co"] }, {}])).toEqual([{ name: "Dana", email: "dana@x.co" }]);
  });
  it("stores the two new intake methods and nothing else", () => {
    const ctx = { path: "/dashboard", traffic: "product" } as any;
    expect(safeAnalyticsMeta("intake_opened", ctx, { method: "quick_add" }).method).toBe("quick_add");
    expect(safeAnalyticsMeta("intake_opened", ctx, { method: "contact_picker" }).method).toBe("contact_picker");
  });
});

describe("quick add form", () => {
  const renderIntake = (onAskAll = vi.fn()) => {
    render(<CustomerIntake businessId="b1" businessName="Acme" isPro={false} isDemo={false} onAskAll={onAskAll} />);
    fireEvent.click(screen.getByTestId("intake-quick-add"));
    return onAskAll;
  };
  it("suggests a typo fix, then saves through the shared insert and opens the composer", async () => {
    const onAskAll = renderIntake();
    expect(screen.getByTestId("intake-quick-add").compareDocumentPosition(screen.getByTestId("intake-upload")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Customer 1 first name"), { target: { value: "Dana" } });
    fireEvent.change(screen.getByLabelText("Customer 1 email"), { target: { value: "dana@gmail.con" } });
    expect(screen.getByText("Did you mean dana@gmail.com?")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("quick-add-save"));
    expect(mocks.insert).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Use this" }));
    fireEvent.click(screen.getByTestId("quick-add-save"));
    await waitFor(() => expect(onAskAll).toHaveBeenCalledWith(1));
    expect(mocks.insert.mock.calls[0][0]).toEqual([{ business_id: "b1", name: "Dana", email: "dana@gmail.com", phone: null, last_job_at: null }]);
    expect(mocks.track).toHaveBeenCalledWith("intake_opened", { method: "quick_add" });
    expect(mocks.track).toHaveBeenCalledWith("intake_import_succeeded", { recipients: "1-10" });
  });
  it("hides the contact picker where the browser lacks it", () => {
    renderIntake();
    expect(screen.queryByTestId("quick-add-picker")).toBeNull();
  });
});
