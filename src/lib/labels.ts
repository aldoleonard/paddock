const LABELS: Record<string, string> = {
  // PaymentPurpose
  BOOKING: "Booking Unit",
  CHECKOUT: "Pelunasan Sesi",
  PACKAGE_PURCHASE: "Beli Paket Jam",
  TOURNAMENT_FEE: "Biaya Turnamen",
  COUNTER_SALE: "Penjualan Counter F&B",

  // PaymentMethod
  MIDTRANS: "Midtrans",
  CASH: "Tunai",
  QRIS_SIM: "QRIS",

  // PaymentStatus
  PENDING: "Menunggu",
  SETTLED: "Lunas",
  EXPIRED: "Kedaluwarsa",
  CANCELLED: "Dibatalkan",
  FAILED: "Gagal",
  REFUND_DUE: "Menunggu Refund",
  REFUNDED: "Sudah Direfund",

  // TournamentStatus
  DRAFT: "Draf",
  OPEN_REGISTRATION: "Buka Pendaftaran",
  ONGOING: "Berlangsung",
  COMPLETED: "Selesai",

  // MatchStatus
  READY: "Siap Main",
  BYE: "Lolos (BYE)",

  // ChargeType
  RENTAL: "Sewa Unit",
  EXTEND: "Perpanjangan",
  OVERTIME: "Overtime",
  TRANSFER_ADJUSTMENT: "Selisih Pindah Unit",
  ADDON: "Tambahan Stik",
  PENALTY: "Denda",

  // FnbOrderStatus
  PENDING_DELIVERY: "Menunggu Diantar",
  DELIVERED: "Sudah Diantar",

  // ShiftStatus
  OPEN: "Aktif",
  CLOSED: "Ditutup",

  // Role
  CUSTOMER: "Pelanggan",
  OPERATOR: "Operator",
  ADMIN: "Admin",

  // Audit Actions
  SHIFT_OPENED: "Buka Shift",
  SHIFT_CLOSED: "Tutup Shift",
  BOOKING_CHECKED_IN: "Check-In Sesi",
  SESSION_CHECKED_OUT: "Checkout Sesi",
  BOOKING_NO_SHOW: "Tandai No-Show",
  UNIT_TRANSFERRED: "Pindah Unit",
  FNB_ITEM_VOIDED: "Void Item F&B",
  TOURNAMENT_CREATED: "Buat Turnamen",
  TOURNAMENT_PUBLISHED: "Publikasi Turnamen",
  BRACKET_GENERATED: "Generate Bracket",
  MATCH_SCORE_RECORDED: "Catat Skor Match",
  TOURNAMENT_CANCELLED: "Batal Turnamen",
  PAYMENT_REFUNDED: "Refund Selesai",
  OPERATOR_CREATED: "Tambah Operator",
  STAFF_TOGGLED: "Ubah Status Staff",
  MIDTRANS_AMOUNT_MISMATCH: "Selisih Nominal Midtrans",
};

export function formatEnumLabel(value: string): string {
  return LABELS[value] ?? value.replace(/_/g, " ");
}
