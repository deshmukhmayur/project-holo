import { describe, expect, it } from "bun:test";
import renderToString from "preact-render-to-string";
import Button from "../../src/components/ui/Button";
import Card from "../../src/components/ui/Card";
import Input from "../../src/components/ui/Input";
import Badge from "../../src/components/ui/Badge";
import Modal from "../../src/components/ui/Modal";
import Select from "../../src/components/ui/Select";
import Figure from "../../src/components/ui/Figure";

describe("Button", () => {
  it("renders its content as a button", () => {
    const html = renderToString(<Button>Save</Button>);
    expect(html).toContain(">Save</button>");
  });

  it("renders differently per variant", () => {
    const neutral = renderToString(<Button>Save</Button>);
    const primary = renderToString(<Button variant="primary">Save</Button>);
    const destructive = renderToString(<Button variant="destructive">Delete</Button>);
    expect(primary).not.toEqual(neutral);
    expect(destructive).not.toEqual(primary);
    expect(destructive).not.toEqual(neutral);
  });

  it("is non-interactive when disabled", () => {
    const html = renderToString(<Button variant="primary" disabled>Save</Button>);
    expect(html).toContain("disabled");
  });

  it("keeps a visible focus affordance", () => {
    const html = renderToString(<Button>Save</Button>);
    expect(html).toContain("focus-visible:");
  });
});

describe("Card", () => {
  it("renders its content in a padded surface by default", () => {
    const padded = renderToString(<Card>body</Card>);
    expect(padded).toContain(">body</div>");
    expect(padded).not.toEqual(renderToString(<Card pad={false}>body</Card>));
  });
});

describe("Input", () => {
  it("renders the placeholder and forwards standard attributes", () => {
    const html = renderToString(<Input type="number" placeholder="Amount" />);
    expect(html).toContain('placeholder="Amount"');
    expect(html).toContain('type="number"');
  });

  it("keeps a visible focus affordance", () => {
    const html = renderToString(<Input />);
    expect(html).toContain("focus-visible:");
  });
});

describe("Badge", () => {
  it("renders semantic tones distinctly", () => {
    const neutral = renderToString(<Badge>+2</Badge>);
    const positive = renderToString(<Badge tone="moss">+2</Badge>);
    const negative = renderToString(<Badge tone="brick">-2</Badge>);
    expect(positive).not.toEqual(neutral);
    expect(negative).not.toEqual(positive);
  });

  it("keeps the value visible for assistive tech", () => {
    const html = renderToString(<Badge tone="moss">+2.4%</Badge>);
    expect(html).toContain(">+2.4%</span>");
  });
});
describe("Modal", () => {
  it("renders a labelled dialog with its content", () => {
    const html = renderToString(
      <Modal title="Add Expense" onClose={() => {}}>
        <form>body</form>
      </Modal>,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-label="Add Expense"');
    expect(html).toContain(">Add Expense</h2>");
  });
});

describe("Select", () => {
  it("renders options and forwards attributes", () => {
    const html = renderToString(
      <Select>
        <option value="INR">INR</option>
      </Select>,
    );
    expect(html).toContain("<select");
    expect(html).toContain('value="INR"');
  });

  it("keeps a visible focus affordance", () => {
    const html = renderToString(<Select />);
    expect(html).toContain("focus-visible:");
  });
});

describe("Figure", () => {
  it("renders the eyebrow label and the numeral", () => {
    const html = renderToString(
      <Figure label="Total outstanding">
        ₹1,00,000
      </Figure>,
    );
    expect(html).toContain("Total outstanding");
    expect(html).toContain("₹1,00,000");
  });

  it("renders an aside slot when given", () => {
    const withAside = renderToString(
      <Figure label="Total" aside={<Badge tone="neutral">3 loans</Badge>}>
        ₹1
      </Figure>,
    );
    expect(withAside).toContain("3 loans");
  });
});
