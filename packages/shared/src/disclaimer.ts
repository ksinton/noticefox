/** The acknowledgment every customer must tick before checkout (Kim, Dec 20 2026).
 *  The exact wording is versioned: lu_disclaimer_versions holds every version ever
 *  shown, and each order stores the version id it accepted. Changing the text means
 *  a new migration row AND bumping UPL_ACK_VERSION here, never editing version 1. */
export const UPL_ACK_VERSION = 1;
export const UPL_ACK_TEXT =
  "I understand NoticeFox is not a law firm, does not give legal advice, and only provides templates and sends mail.";
