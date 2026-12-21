/**
 * Errors the services throw on purpose. Each carries a message that is safe
 * and friendly to show a parent; anything else is a bug and gets logged.
 */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class DailyLimitReachedError extends DomainError {
  constructor(badgeName: string) {
    super(`${badgeName} has already been earned today.`);
  }
}

export class OnceOnlyAwardedError extends DomainError {
  constructor(badgeName: string) {
    super(`${badgeName} is one time only, and it has already been earned.`);
  }
}

export class BadgeArchivedError extends DomainError {
  constructor() {
    super("That badge has been removed, so it can't be awarded.");
  }
}

export type UndoReason = "collected" | "consumed-by-later-event" | "delivered" | "already-undone";

const UNDO_MESSAGES: Record<UndoReason, string> = {
  collected: "That badge has already been collected, so it stays.",
  "consumed-by-later-event": "A later level-up used that badge. Undo the later award first.",
  delivered: "A reward from that award has already been delivered.",
  "already-undone": "That award has already been undone.",
};

export class UndoNotAllowedError extends DomainError {
  constructor(public readonly reason: UndoReason) {
    super(UNDO_MESSAGES[reason]);
  }
}

export class NotFoundError extends DomainError {
  constructor(what: string) {
    super(`${what} could not be found.`);
  }
}

export class ValidationError extends DomainError {}
