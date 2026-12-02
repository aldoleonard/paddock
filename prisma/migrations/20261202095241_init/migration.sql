-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'OPERATOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "ConsoleType" AS ENUM ('PS4', 'PS5');

-- CreateEnum
CREATE TYPE "RoomCategory" AS ENUM ('REGULAR', 'VIP');

-- CreateEnum
CREATE TYPE "UnitStatus" AS ENUM ('ACTIVE', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "DayType" AS ENUM ('WEEKDAY', 'WEEKEND');

-- CreateEnum
CREATE TYPE "PackageDayRule" AS ENUM ('ANY', 'WEEKDAY', 'WEEKEND');

-- CreateEnum
CREATE TYPE "BookingSource" AS ENUM ('ONLINE', 'WALK_IN');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "PaymentPlan" AS ENUM ('DP', 'FULL', 'BALANCE', 'POSTPAID');

-- CreateEnum
CREATE TYPE "ChargeType" AS ENUM ('RENTAL', 'EXTEND', 'OVERTIME', 'TRANSFER_ADJUSTMENT', 'ADDON', 'PENALTY');

-- CreateEnum
CREATE TYPE "PaymentPurpose" AS ENUM ('BOOKING', 'CHECKOUT', 'PACKAGE_PURCHASE', 'TOURNAMENT_FEE', 'COUNTER_SALE');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('MIDTRANS', 'CASH', 'QRIS_SIM');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SETTLED', 'EXPIRED', 'CANCELLED', 'FAILED', 'REFUND_DUE', 'REFUNDED');

-- CreateEnum
CREATE TYPE "LedgerType" AS ENUM ('PURCHASE', 'USAGE', 'REFUND');

-- CreateEnum
CREATE TYPE "MenuCategory" AS ENUM ('FOOD', 'DRINK', 'ADDON');

-- CreateEnum
CREATE TYPE "FnbOrderType" AS ENUM ('SESSION_TAB', 'COUNTER_SALE');

-- CreateEnum
CREATE TYPE "FnbOrderSource" AS ENUM ('CUSTOMER', 'OPERATOR');

-- CreateEnum
CREATE TYPE "FnbOrderStatus" AS ENUM ('PENDING_DELIVERY', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ShiftStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('PENDING_PAYMENT', 'PAID', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TournamentStatus" AS ENUM ('DRAFT', 'OPEN_REGISTRATION', 'ONGOING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "RegistrationPayment" AS ENUM ('FREE', 'MIDTRANS', 'BALANCE');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('PENDING', 'READY', 'COMPLETED', 'BYE');

-- CreateEnum
CREATE TYPE "WinReason" AS ENUM ('NORMAL', 'WALKOVER', 'BYE');

-- CreateEnum
CREATE TYPE "BracketSlot" AS ENUM ('TOP', 'BOTTOM');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'CUSTOMER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Zone" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roomCategory" "RoomCategory" NOT NULL,
    "balanceMultiplier" DECIMAL(4,2) NOT NULL DEFAULT 1.00,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Zone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsoleUnit" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "consoleType" "ConsoleType" NOT NULL,
    "status" "UnitStatus" NOT NULL DEFAULT 'ACTIVE',
    "displaySpec" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 2,
    "includedControllers" INTEGER NOT NULL DEFAULT 2,
    "maxExtraControllers" INTEGER NOT NULL DEFAULT 2,
    "gridRow" INTEGER NOT NULL,
    "gridCol" INTEGER NOT NULL,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConsoleUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Game" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "genre" TEXT,
    "coverUrl" TEXT,
    "maxPlayers" INTEGER,
    "isPopular" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Game_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnitGame" (
    "unitId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,

    CONSTRAINT "UnitGame_pkey" PRIMARY KEY ("unitId","gameId")
);

-- CreateTable
CREATE TABLE "RateRule" (
    "id" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "dayType" "DayType" NOT NULL,
    "hourlyRate" INTEGER NOT NULL,

    CONSTRAINT "RateRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DurationPackage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "dayRule" "PackageDayRule" NOT NULL DEFAULT 'ANY',
    "durationMinutes" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "fixedStartTime" TEXT,
    "isOvernight" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "DurationPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrepaidPackage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "PrepaidPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "loungeName" TEXT NOT NULL,
    "loungeAddress" TEXT NOT NULL,
    "loungePhone" TEXT NOT NULL,
    "openTime" TEXT NOT NULL DEFAULT '10:00',
    "closeTime" TEXT NOT NULL DEFAULT '24:00',
    "overnightEndTime" TEXT NOT NULL DEFAULT '06:00',
    "slotGranularityMinutes" INTEGER NOT NULL DEFAULT 30,
    "minBookingMinutes" INTEGER NOT NULL DEFAULT 60,
    "minWalkInMinutes" INTEGER NOT NULL DEFAULT 30,
    "maxBookingDaysAhead" INTEGER NOT NULL DEFAULT 7,
    "holdMinutes" INTEGER NOT NULL DEFAULT 15,
    "maxActiveHoldsPerUser" INTEGER NOT NULL DEFAULT 2,
    "dpPercent" INTEGER NOT NULL DEFAULT 50,
    "cancelCutoffHours" INTEGER NOT NULL DEFAULT 2,
    "graceMinutes" INTEGER NOT NULL DEFAULT 15,
    "earlyCheckInMinutes" INTEGER NOT NULL DEFAULT 10,
    "bookedSoonMinutes" INTEGER NOT NULL DEFAULT 60,
    "warningMinutes" INTEGER NOT NULL DEFAULT 10,
    "overtimeGraceMinutes" INTEGER NOT NULL DEFAULT 5,
    "overtimeBlockMinutes" INTEGER NOT NULL DEFAULT 15,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "source" "BookingSource" NOT NULL,
    "status" "BookingStatus" NOT NULL,
    "userId" TEXT,
    "walkInName" TEXT,
    "walkInPhone" TEXT,
    "unitId" TEXT NOT NULL,
    "zoneCodeSnapshot" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "checkedInAt" TIMESTAMP(3),
    "checkedOutAt" TIMESTAMP(3),
    "paymentPlan" "PaymentPlan" NOT NULL,
    "durationPackageId" TEXT,
    "dayTypeSnapshot" "DayType" NOT NULL,
    "hourlyRateSnapshot" INTEGER NOT NULL,
    "baseAmount" INTEGER NOT NULL,
    "dpAmount" INTEGER NOT NULL DEFAULT 0,
    "paidAmount" INTEGER NOT NULL DEFAULT 0,
    "balanceMinutesUsed" INTEGER NOT NULL DEFAULT 0,
    "extraControllers" INTEGER NOT NULL DEFAULT 0,
    "totalAmount" INTEGER,
    "controllersReturned" INTEGER,
    "handoverNote" TEXT,
    "cancelReason" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "noShowAt" TIMESTAMP(3),
    "createdById" TEXT,
    "checkedInById" TEXT,
    "checkedOutById" TEXT,
    "checkoutShiftId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingCharge" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "type" "ChargeType" NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceSnapshot" INTEGER NOT NULL,
    "hourlyRateSnapshot" INTEGER,
    "amount" INTEGER NOT NULL,
    "minutesFromBalance" INTEGER NOT NULL DEFAULT 0,
    "menuItemId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingCharge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnitTransfer" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "fromUnitId" TEXT NOT NULL,
    "toUnitId" TEXT NOT NULL,
    "fromStartAt" TIMESTAMP(3) NOT NULL,
    "transferredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "createdById" TEXT NOT NULL,

    CONSTRAINT "UnitTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "purpose" "PaymentPurpose" NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" INTEGER NOT NULL,
    "cashTendered" INTEGER,
    "changeAmount" INTEGER,
    "bookingId" TEXT,
    "packagePurchaseId" TEXT,
    "registrationId" TEXT,
    "fnbOrderId" TEXT,
    "shiftId" TEXT,
    "snapToken" TEXT,
    "snapRedirectUrl" TEXT,
    "midtransTransactionId" TEXT,
    "midtransStatus" TEXT,
    "rawNotification" JSONB,
    "isSimulated" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3),
    "settledAt" TIMESTAMP(3),
    "refundNote" TEXT,
    "refundedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PackagePurchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "prepaidPackageId" TEXT NOT NULL,
    "minutesSnapshot" INTEGER NOT NULL,
    "priceSnapshot" INTEGER NOT NULL,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PackagePurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimeLedger" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "LedgerType" NOT NULL,
    "minutes" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "bookingId" TEXT,
    "packagePurchaseId" TEXT,
    "registrationId" TEXT,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TimeLedger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "MenuCategory" NOT NULL,
    "price" INTEGER NOT NULL,
    "stock" INTEGER,
    "isControllerAddon" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FnbOrder" (
    "id" TEXT NOT NULL,
    "type" "FnbOrderType" NOT NULL,
    "source" "FnbOrderSource" NOT NULL,
    "status" "FnbOrderStatus" NOT NULL,
    "bookingId" TEXT,
    "shiftId" TEXT,
    "total" INTEGER NOT NULL,
    "note" TEXT,
    "cancelReason" TEXT,
    "createdById" TEXT NOT NULL,
    "deliveredById" TEXT,
    "deliveredAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FnbOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FnbOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "nameSnapshot" TEXT NOT NULL,
    "unitPriceSnapshot" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "subtotal" INTEGER NOT NULL,
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "voidedById" TEXT,

    CONSTRAINT "FnbOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashierShift" (
    "id" TEXT NOT NULL,
    "operatorId" TEXT NOT NULL,
    "status" "ShiftStatus" NOT NULL DEFAULT 'OPEN',
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "openingCash" INTEGER NOT NULL,
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "expectedCash" INTEGER,
    "actualCash" INTEGER,
    "variance" INTEGER,
    "qrisTotal" INTEGER,
    "midtransTotal" INTEGER,
    "nonCashTotal" INTEGER,
    "closingNote" TEXT,

    CONSTRAINT "CashierShift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tournament" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rules" TEXT NOT NULL,
    "prizeInfo" TEXT,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "capacity" INTEGER NOT NULL,
    "bracketSize" INTEGER,
    "entryFee" INTEGER NOT NULL DEFAULT 0,
    "entryFeeMinutes" INTEGER,
    "status" "TournamentStatus" NOT NULL DEFAULT 'DRAFT',
    "registrationClosedAt" TIMESTAMP(3),
    "championRegistrationId" TEXT,
    "runnerUpRegistrationId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tournament_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentUnitBlock" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TournamentUnitBlock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentRegistration" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "RegistrationStatus" NOT NULL,
    "paymentMethod" "RegistrationPayment" NOT NULL,
    "feeSnapshot" INTEGER NOT NULL,
    "feeMinutesSnapshot" INTEGER,
    "expiresAt" TIMESTAMP(3),
    "seed" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TournamentRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Match" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "matchNumber" INTEGER NOT NULL,
    "status" "MatchStatus" NOT NULL DEFAULT 'PENDING',
    "participantAId" TEXT,
    "participantBId" TEXT,
    "scoreA" INTEGER,
    "scoreB" INTEGER,
    "winnerId" TEXT,
    "winReason" "WinReason",
    "nextMatchId" TEXT,
    "nextSlot" "BracketSlot",
    "unitId" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE UNIQUE INDEX "Zone_code_key" ON "Zone"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ConsoleUnit_code_key" ON "ConsoleUnit"("code");

-- CreateIndex
CREATE INDEX "ConsoleUnit_zoneId_isActive_idx" ON "ConsoleUnit"("zoneId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Game_slug_key" ON "Game"("slug");

-- CreateIndex
CREATE INDEX "UnitGame_gameId_idx" ON "UnitGame"("gameId");

-- CreateIndex
CREATE UNIQUE INDEX "RateRule_zoneId_dayType_key" ON "RateRule"("zoneId", "dayType");

-- CreateIndex
CREATE INDEX "DurationPackage_zoneId_isActive_idx" ON "DurationPackage"("zoneId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_code_key" ON "Booking"("code");

-- CreateIndex
CREATE INDEX "Booking_unitId_startAt_endAt_idx" ON "Booking"("unitId", "startAt", "endAt");

-- CreateIndex
CREATE INDEX "Booking_status_expiresAt_idx" ON "Booking"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "Booking_userId_startAt_idx" ON "Booking"("userId", "startAt");

-- CreateIndex
CREATE INDEX "Booking_startAt_idx" ON "Booking"("startAt");

-- CreateIndex
CREATE INDEX "Booking_checkedOutAt_idx" ON "Booking"("checkedOutAt");

-- CreateIndex
CREATE INDEX "BookingCharge_bookingId_idx" ON "BookingCharge"("bookingId");

-- CreateIndex
CREATE INDEX "BookingCharge_type_createdAt_idx" ON "BookingCharge"("type", "createdAt");

-- CreateIndex
CREATE INDEX "UnitTransfer_bookingId_idx" ON "UnitTransfer"("bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_orderId_key" ON "Payment"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_packagePurchaseId_key" ON "Payment"("packagePurchaseId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_fnbOrderId_key" ON "Payment"("fnbOrderId");

-- CreateIndex
CREATE INDEX "Payment_status_settledAt_idx" ON "Payment"("status", "settledAt");

-- CreateIndex
CREATE INDEX "Payment_shiftId_method_status_idx" ON "Payment"("shiftId", "method", "status");

-- CreateIndex
CREATE INDEX "Payment_purpose_createdAt_idx" ON "Payment"("purpose", "createdAt");

-- CreateIndex
CREATE INDEX "Payment_bookingId_idx" ON "Payment"("bookingId");

-- CreateIndex
CREATE INDEX "Payment_registrationId_idx" ON "Payment"("registrationId");

-- CreateIndex
CREATE INDEX "PackagePurchase_userId_createdAt_idx" ON "PackagePurchase"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PackagePurchase_status_expiresAt_idx" ON "PackagePurchase"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "TimeLedger_userId_createdAt_idx" ON "TimeLedger"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "MenuItem_category_isActive_idx" ON "MenuItem"("category", "isActive");

-- CreateIndex
CREATE INDEX "FnbOrder_status_type_idx" ON "FnbOrder"("status", "type");

-- CreateIndex
CREATE INDEX "FnbOrder_bookingId_idx" ON "FnbOrder"("bookingId");

-- CreateIndex
CREATE INDEX "FnbOrder_type_deliveredAt_idx" ON "FnbOrder"("type", "deliveredAt");

-- CreateIndex
CREATE INDEX "FnbOrderItem_orderId_idx" ON "FnbOrderItem"("orderId");

-- CreateIndex
CREATE INDEX "FnbOrderItem_menuItemId_idx" ON "FnbOrderItem"("menuItemId");

-- CreateIndex
CREATE INDEX "CashierShift_status_idx" ON "CashierShift"("status");

-- CreateIndex
CREATE INDEX "CashierShift_openedAt_idx" ON "CashierShift"("openedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Tournament_slug_key" ON "Tournament"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Tournament_championRegistrationId_key" ON "Tournament"("championRegistrationId");

-- CreateIndex
CREATE UNIQUE INDEX "Tournament_runnerUpRegistrationId_key" ON "Tournament"("runnerUpRegistrationId");

-- CreateIndex
CREATE INDEX "Tournament_status_startAt_idx" ON "Tournament"("status", "startAt");

-- CreateIndex
CREATE INDEX "TournamentUnitBlock_unitId_startAt_endAt_idx" ON "TournamentUnitBlock"("unitId", "startAt", "endAt");

-- CreateIndex
CREATE UNIQUE INDEX "TournamentUnitBlock_tournamentId_unitId_key" ON "TournamentUnitBlock"("tournamentId", "unitId");

-- CreateIndex
CREATE INDEX "TournamentRegistration_tournamentId_status_idx" ON "TournamentRegistration"("tournamentId", "status");

-- CreateIndex
CREATE INDEX "TournamentRegistration_userId_idx" ON "TournamentRegistration"("userId");

-- CreateIndex
CREATE INDEX "Match_tournamentId_status_idx" ON "Match"("tournamentId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Match_tournamentId_roundNumber_matchNumber_key" ON "Match"("tournamentId", "roundNumber", "matchNumber");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "ConsoleUnit" ADD CONSTRAINT "ConsoleUnit_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitGame" ADD CONSTRAINT "UnitGame_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ConsoleUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitGame" ADD CONSTRAINT "UnitGame_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RateRule" ADD CONSTRAINT "RateRule_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DurationPackage" ADD CONSTRAINT "DurationPackage_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ConsoleUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_durationPackageId_fkey" FOREIGN KEY ("durationPackageId") REFERENCES "DurationPackage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingCharge" ADD CONSTRAINT "BookingCharge_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitTransfer" ADD CONSTRAINT "UnitTransfer_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitTransfer" ADD CONSTRAINT "UnitTransfer_fromUnitId_fkey" FOREIGN KEY ("fromUnitId") REFERENCES "ConsoleUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitTransfer" ADD CONSTRAINT "UnitTransfer_toUnitId_fkey" FOREIGN KEY ("toUnitId") REFERENCES "ConsoleUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_packagePurchaseId_fkey" FOREIGN KEY ("packagePurchaseId") REFERENCES "PackagePurchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "TournamentRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_fnbOrderId_fkey" FOREIGN KEY ("fnbOrderId") REFERENCES "FnbOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "CashierShift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackagePurchase" ADD CONSTRAINT "PackagePurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackagePurchase" ADD CONSTRAINT "PackagePurchase_prepaidPackageId_fkey" FOREIGN KEY ("prepaidPackageId") REFERENCES "PrepaidPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeLedger" ADD CONSTRAINT "TimeLedger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeLedger" ADD CONSTRAINT "TimeLedger_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeLedger" ADD CONSTRAINT "TimeLedger_packagePurchaseId_fkey" FOREIGN KEY ("packagePurchaseId") REFERENCES "PackagePurchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeLedger" ADD CONSTRAINT "TimeLedger_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "TournamentRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FnbOrder" ADD CONSTRAINT "FnbOrder_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FnbOrder" ADD CONSTRAINT "FnbOrder_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "CashierShift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FnbOrderItem" ADD CONSTRAINT "FnbOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "FnbOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FnbOrderItem" ADD CONSTRAINT "FnbOrderItem_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashierShift" ADD CONSTRAINT "CashierShift_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_championRegistrationId_fkey" FOREIGN KEY ("championRegistrationId") REFERENCES "TournamentRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_runnerUpRegistrationId_fkey" FOREIGN KEY ("runnerUpRegistrationId") REFERENCES "TournamentRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentUnitBlock" ADD CONSTRAINT "TournamentUnitBlock_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentUnitBlock" ADD CONSTRAINT "TournamentUnitBlock_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ConsoleUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentRegistration" ADD CONSTRAINT "TournamentRegistration_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentRegistration" ADD CONSTRAINT "TournamentRegistration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_participantAId_fkey" FOREIGN KEY ("participantAId") REFERENCES "TournamentRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_participantBId_fkey" FOREIGN KEY ("participantBId") REFERENCES "TournamentRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_winnerId_fkey" FOREIGN KEY ("winnerId") REFERENCES "TournamentRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_nextMatchId_fkey" FOREIGN KEY ("nextMatchId") REFERENCES "Match"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ConsoleUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ───────────────────────── PadDock Custom Integrity SQL (PRD §6.3) ─────────────────────────

-- 1) Exclusion constraint anti-overlap booking (defense in depth)
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Booking" ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist ("unitId" WITH =, tsrange("startAt", "endAt", '[)') WITH &&)
  WHERE (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'ACTIVE'));

-- 2) Value integrity CHECK constraints
ALTER TABLE "Booking"       ADD CONSTRAINT booking_interval_valid CHECK ("endAt" > "startAt");
ALTER TABLE "MenuItem"      ADD CONSTRAINT menu_stock_non_negative CHECK (stock IS NULL OR stock >= 0);
ALTER TABLE "MenuItem"      ADD CONSTRAINT menu_price_non_negative CHECK (price >= 0);
ALTER TABLE "Tournament"    ADD CONSTRAINT tournament_capacity_valid CHECK (capacity IN (4, 8, 16));
ALTER TABLE "Tournament"    ADD CONSTRAINT tournament_interval_valid CHECK ("endAt" > "startAt");
ALTER TABLE "BookingCharge" ADD CONSTRAINT charge_amount_non_negative CHECK (amount >= 0);
ALTER TABLE "Payment"       ADD CONSTRAINT payment_amount_positive CHECK (amount > 0);
ALTER TABLE "FnbOrderItem"  ADD CONSTRAINT fnb_qty_positive CHECK (quantity > 0);
ALTER TABLE "Match"         ADD CONSTRAINT match_score_non_negative CHECK ((("scoreA" IS NULL) OR "scoreA" >= 0) AND (("scoreB" IS NULL) OR "scoreB" >= 0));

-- 3) Hanya satu shift OPEN secara global
CREATE UNIQUE INDEX cashier_shift_single_open ON "CashierShift" (status) WHERE status = 'OPEN';

-- 4) Hanya satu add-on stik aktif
CREATE UNIQUE INDEX menu_single_controller_addon ON "MenuItem" ("isControllerAddon")
  WHERE "isControllerAddon" = true AND "isActive" = true;

-- 5) Satu registrasi aktif per user per turnamen
CREATE UNIQUE INDEX registration_one_active ON "TournamentRegistration" ("tournamentId", "userId")
  WHERE status IN ('PENDING_PAYMENT', 'CONFIRMED');

-- 6) Idempotensi ledger
CREATE UNIQUE INDEX ledger_once_per_booking      ON "TimeLedger" (type, "bookingId")         WHERE "bookingId" IS NOT NULL;
CREATE UNIQUE INDEX ledger_once_per_registration ON "TimeLedger" (type, "registrationId")    WHERE "registrationId" IS NOT NULL;
CREATE UNIQUE INDEX ledger_once_per_purchase     ON "TimeLedger" (type, "packagePurchaseId") WHERE "packagePurchaseId" IS NOT NULL;

-- 7) Ledger append-only trigger
CREATE OR REPLACE FUNCTION time_ledger_block_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'TimeLedger is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER time_ledger_no_update BEFORE UPDATE OR DELETE ON "TimeLedger"
  FOR EACH ROW EXECUTE FUNCTION time_ledger_block_mutation();
