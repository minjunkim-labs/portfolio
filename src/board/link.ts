// What the page and the phone say to each other through the server, and the rule that the case is about.
// The server (worker/index.ts), the board and the phone share this file, so all three keep the same rule.

/** `one`: a single connection, which every new QR takes for itself. `each`: a connection for every transaction. */
export type Links = "one" | "each";
/** Whether a check that is under way lives on when the QR changes. */
export const survives = (links: Links) => links === "each";

/** Seconds that a QR stays on the board, and seconds until its code is worth nothing: the time of the QR and of one check. */
export const QR_LASTS = 30;
export const CODE_LASTS = QR_LASTS + 15;
/** Seconds that one phone may stay. */
export const VISIT_LASTS = 180;

/** Letters that nobody mixes up. All of them are in the short alphabet of a QR code. */
const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const ROOM_LONG = 9;
export const CODE_LONG = 6;
export const TOKEN = new RegExp(`^[${LETTERS}]{${ROOM_LONG + CODE_LONG}}$`);
/** Five random bits a letter. */
export const secret = (length: number) => [...crypto.getRandomValues(new Uint8Array(length))].map((v) => LETTERS[v & 31]).join("");

/** Why the server ended a connection. */
export const ENDS = { late: 4001, cut: 4002, left: 4003, busy: 4004, time: 4005, bad: 4006 } as const;

export type ToBoard = { t: "qr"; token: string } | { t: "in" } | { t: "draw"; name: string } | { t: "check"; name: string } | { t: "cut" } | { t: "out" };
export type FromBoard = { t: "next" } | { t: "links"; links: Links } | { t: "done" } | { t: "drop" };
export type ToPhone = { t: "in" } | { t: "done" };
export type FromPhone = { t: "draw" | "check"; name: string };
