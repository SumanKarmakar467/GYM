// Reserved boundaries. No unverified client event can post payments or attendance.
export class PaymentProvider {
  async verifySettlement(_signedEvent) {
    throw Error("Online payments are not configured");
  }
}
export class CheckInProvider {
  async verifySingleUsePass(_authenticatedUser, _signedPass) {
    throw Error("QR check-in is not configured");
  }
}
