/** The canned example company and its sample records. Invented people, 555 phone numbers and example.com addresses. */
import { addDays, emptyBook, fromIso, type Book, type Customer, type Job, type LineItem, type Site } from "./logic";
import { kitOf } from "./trades";

const kit = kitOf("painting");
export const DEMO_SITE: Site = { name: "Heron Lane Painting", trade: "painting", city: "vancouver", services: kit.services, theme: "pine", photo: "paint-after", about: kit.sample.about, sample: true };
export const DEMO_TAX = 500;

const line = (id: string, label: string, qty: number, dollars: number): LineItem => ({ id, label, qty, unitCents: Math.round(dollars * 100) });
/** The worked example the homepage and the starter job share: 3 rooms, $2,130.00 before tax. */
export const STARTER_ITEMS: LineItem[] = [line("s1", "Walls, two coats (per room)", 3, 420), line("s2", "Trim and doors (per room)", 3, 140), line("s3", "Patch and prep (per hour)", 4, 65), line("s4", "Paint and supplies", 1, 190)];
export const STARTER = { customer: "Priya Raman", area: "Kitsilano", service: "Interior painting", question: kit.question.label, answer: "Interior", details: kit.sample.job };

/** The next weekday at least `n` days out, so a sample visit does not land on a weekend. */
const workday = (today: string, n: number) => { let d = addDays(today, n); while ([0, 6].includes(fromIso(d).getDay())) d = addDays(d, 1); return d; };

export function seedDemo(today: string, now = new Date()): Book {
  const stamp = (daysAgo: number) => new Date(now.getTime() - daysAgo * 86400000).toISOString();
  const person = (id: string, name: string, area: string, n: number): Customer => ({ id, name, area, phone: `604-555-01${n}`, email: `${name.split(" ")[0].toLowerCase()}@example.com`, sample: true });
  const customers = [person("c1", STARTER.customer, STARTER.area, 42), person("c2", "Marcus Bell", "Mount Pleasant", 17), person("c3", "Elena Fuentes", "Burnaby Heights", 63), person("c4", "Tom Okafor", "Hastings-Sunrise", 28),
    person("c5", "Grace Lindqvist", "Dunbar", 51), person("c6", "Hannah Cho", "Lynn Valley", 36), person("c7", "Dev Patel", "Kerrisdale", 74), person("c8", "Rosa Almeida", "Deer Lake", 89)];
  const job = (id: string, customerId: string, service: string, details: string, daysAgo: number, patch: Partial<Job>): Job => ({ id, customerId, service, details, source: "site", createdAt: stamp(daysAgo), items: [], taxBps: DEMO_TAX,
    quote: null, visit: null, doneAt: null, invoice: null, payment: null, sample: true, question: kit.question.label, ...patch });
  const accepted = (daysAgo: number) => ({ status: "accepted" as const, version: 1, sentAt: stamp(daysAgo + 1), acceptedAt: stamp(daysAgo) });
  const cabinets = [line("a1", "Cabinet doors and drawer fronts, sprayed", 22, 58), line("a2", "Cabinet boxes, brushed and rolled", 1, 380), line("a3", "Paint and supplies", 1, 210)];
  const trim = [line("b1", "Exterior trim, scrape and two coats", 1, 940), line("b2", "Front door, sanded and sprayed", 1, 260), line("b3", "Paint and supplies", 1, 120)];
  const bedrooms = [line("d1", "Walls, two coats (per room)", 2, 420), line("d2", "Ceilings (per room)", 2, 160), line("d3", "Paint and supplies", 1, 150)];
  const stairs = [line("e1", "Stairwell walls, two coats", 1, 780), line("e2", "Upper hall", 1, 360), line("e3", "Patch and prep (per hour)", 3, 65), line("e4", "Paint and supplies", 1, 160)];
  const suite = [line("f1", "Walls, two coats (per room)", 4, 420), line("f2", "Trim and doors (per room)", 4, 140), line("f3", "Paint and supplies", 1, 240)];
  const deck = [line("g1", "Deck wash and sand", 1, 320), line("g2", "Stain, two coats (per sq ft)", 240, 2.25), line("g3", "Stain and supplies", 1, 185)];
  const exterior = [line("h1", "Siding, wash and two coats", 1, 4200), line("h2", "Trim, fascia and soffits", 1, 1450), line("h3", "Paint and supplies", 1, 780)];
  const jobs: Job[] = [
    job("j1", "c1", STARTER.service, STARTER.details, 0, { answer: STARTER.answer, samplePhoto: "paint-before", starter: true }),
    job("j2", "c2", "Cabinet refinishing", "Kitchen cabinets are solid oak in good shape. We want them a soft white. Doors and drawer fronts, plus the boxes.", 2, { answer: "Interior", items: cabinets, quote: { status: "sent", version: 1, sentAt: stamp(1) } }),
    job("j3", "c3", "Trim and doors", "Exterior trim is peeling on the south side. The front door needs a fresh coat in the same dark green.", 5, { answer: "Exterior", items: trim, quote: accepted(1) }),
    job("j4", "c4", "Interior painting", "Two bedrooms upstairs, walls and ceilings. Furniture will be moved to the middle of each room.", 9, { answer: "Interior", items: bedrooms, quote: accepted(6), visit: { date: today, start: "09:00", hours: 5 } }),
    job("j5", "c5", "Interior painting", "Stairwell and upper hall. High wall over the stairs, so a ladder plank will be needed.", 7, { answer: "Interior", items: stairs, quote: accepted(4), visit: { date: workday(today, 2), start: "08:30", hours: 6 } }),
    job("j6", "c6", "Interior painting", "Basement suite between tenants. Four rooms, walls and trim, all one colour.", 14, { answer: "Interior", items: suite, quote: accepted(11), visit: { date: addDays(today, -1), start: "08:00", hours: 8 }, doneAt: stamp(1) }),
    job("j7", "c7", "Deck and fence staining", "Back deck is grey and dry. About 240 square feet, plus the steps.", 21, { answer: "Exterior", items: deck, quote: accepted(17), visit: { date: addDays(today, -6), start: "09:00", hours: 6 }, doneAt: stamp(6),
      invoice: { number: "INV-1042", issuedAt: stamp(5), items: deck, taxBps: DEMO_TAX } }),
    job("j8", "c8", "Exterior painting", "Whole exterior of a two storey house. Siding and trim, same colours as now.", 40, { answer: "Exterior", samplePhoto: "paint-burnaby", items: exterior, quote: accepted(33), visit: { date: addDays(today, -20), start: "08:00", hours: 8 }, doneAt: stamp(18),
      invoice: { number: "INV-1041", issuedAt: stamp(18), items: exterior, taxBps: DEMO_TAX }, payment: { receipt: "R-1041", method: "E-transfer", amountCents: 675150, paidAt: stamp(15) } }),
  ];
  return { ...emptyBook(), customers, jobs, nextInvoice: 1043 };
}
