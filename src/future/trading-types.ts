export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offeredWeaponIds: string[];
  requestedWeaponIds: string[];
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
  createdAt: number;
}

export interface TradingService {
  createOffer(toPlayerId: string, offeredWeaponIds: string[], requestedWeaponIds: string[]): Promise<TradeOffer>;
  acceptOffer(offerId: string): Promise<void>;
  declineOffer(offerId: string): Promise<void>;
}

// Trading is intentionally not implemented in v1. Future ownership changes must
// be validated and committed atomically by a server-authoritative backend.
