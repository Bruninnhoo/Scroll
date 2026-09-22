-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('active', 'on_hiatus', 'finished', 'archived');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('scheduled', 'active', 'ended');

-- CreateEnum
CREATE TYPE "Visibility" AS ENUM ('public', 'private', 'unlisted');

-- CreateEnum
CREATE TYPE "ContentType" AS ENUM ('creature', 'item', 'spell', 'map');

-- CreateEnum
CREATE TYPE "ItemCategory" AS ENUM ('weapon', 'armor', 'potion', 'scroll', 'wondrous', 'consumable', 'misc');

-- CreateEnum
CREATE TYPE "GridType" AS ENUM ('none', 'square', 'hex');

-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('gm', 'player');

-- CreateEnum
CREATE TYPE "TokenType" AS ENUM ('player', 'creature');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "avatarKey" TEXT,
    "invitedById" TEXT,
    "inviteCodeUsed" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InviteCode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "usesCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InviteCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RpgSystem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "creatureSchema" JSONB NOT NULL DEFAULT '[]',
    "itemSchema" JSONB NOT NULL DEFAULT '[]',
    "spellSchema" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "RpgSystem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttributeDefinition" (
    "id" TEXT NOT NULL,
    "systemId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "inputType" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "defaultValue" JSONB,
    "min" INTEGER,
    "max" INTEGER,
    "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "behavior" TEXT NOT NULL DEFAULT 'static',
    "rollable" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AttributeDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterTemplate" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "systemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "portraitKey" TEXT,
    "backstory" TEXT,
    "notes" TEXT,
    "attributeValues" JSONB NOT NULL DEFAULT '{}',
    "token" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CharacterTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "systemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "inviteCode" TEXT NOT NULL,
    "status" "CampaignStatus" NOT NULL DEFAULT 'active',
    "maxPlayers" INTEGER,
    "coverImageKey" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "privateLibraryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignMember" (
    "campaignId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL DEFAULT 'player',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignMember_pkey" PRIMARY KEY ("campaignId","userId")
);

-- CreateTable
CREATE TABLE "CampaignImport" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "contentType" "ContentType" NOT NULL,
    "contentId" TEXT NOT NULL,
    "libraryId" TEXT,
    "importMode" TEXT NOT NULL,
    "customName" TEXT,
    "overrides" JSONB,
    "starter" BOOLEAN NOT NULL DEFAULT false,
    "starterQuantity" INTEGER,
    "importedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignCharacter" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "currentHp" INTEGER,
    "notes" TEXT,
    "token" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignCharacter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryEntry" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "importId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "equipped" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,

    CONSTRAINT "InventoryEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalNote" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "content" TEXT NOT NULL DEFAULT '',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JournalNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "sessionNumber" INTEGER NOT NULL,
    "title" TEXT,
    "summary" TEXT,
    "status" "SessionStatus" NOT NULL DEFAULT 'scheduled',
    "scheduledAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "activeSceneId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionAttendee" (
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessionAttendee_pkey" PRIMARY KEY ("sessionId","userId")
);

-- CreateTable
CREATE TABLE "BoardState" (
    "sessionId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "state" JSONB NOT NULL DEFAULT '{}',
    "version" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BoardState_pkey" PRIMARY KEY ("sessionId")
);

-- CreateTable
CREATE TABLE "Scene" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "mapImageKey" TEXT,
    "gridType" "GridType" NOT NULL DEFAULT 'square',
    "gridCellSizePx" INTEGER NOT NULL DEFAULT 70,
    "spawnX" INTEGER NOT NULL DEFAULT 0,
    "spawnY" INTEGER NOT NULL DEFAULT 0,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Scene_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SceneToken" (
    "id" TEXT NOT NULL,
    "sceneId" TEXT NOT NULL,
    "type" "TokenType" NOT NULL DEFAULT 'creature',
    "label" TEXT NOT NULL,
    "characterId" TEXT,
    "importId" TEXT,
    "size" INTEGER NOT NULL DEFAULT 1,
    "visibleTo" TEXT NOT NULL DEFAULT 'all',
    "thumbnailKey" TEXT,
    "x" INTEGER NOT NULL DEFAULT 0,
    "y" INTEGER NOT NULL DEFAULT 0,
    "combatState" JSONB,

    CONSTRAINT "SceneToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Library" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "systemId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "thumbnailKey" TEXT,
    "iconKey" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "visibility" "Visibility" NOT NULL DEFAULT 'public',
    "likesCount" INTEGER NOT NULL DEFAULT 0,
    "reviewsCount" INTEGER NOT NULL DEFAULT 0,
    "reviewsAvg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "importsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Library_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LibraryCreature" (
    "id" TEXT NOT NULL,
    "libraryId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "sourceId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "lore" TEXT,
    "visualDescription" TEXT,
    "personality" TEXT,
    "thumbnailKey" TEXT,
    "token" JSONB NOT NULL DEFAULT '{}',
    "size" INTEGER NOT NULL DEFAULT 1,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "visibility" "Visibility" NOT NULL DEFAULT 'public',
    "importsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LibraryCreature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LibraryItem" (
    "id" TEXT NOT NULL,
    "libraryId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "sourceId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "thumbnailKey" TEXT,
    "category" "ItemCategory",
    "starterItem" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "visibility" "Visibility" NOT NULL DEFAULT 'public',
    "importsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LibraryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LibrarySpell" (
    "id" TEXT NOT NULL,
    "libraryId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "sourceId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "thumbnailKey" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "visibility" "Visibility" NOT NULL DEFAULT 'public',
    "importsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LibrarySpell_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LibraryMap" (
    "id" TEXT NOT NULL,
    "libraryId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "sourceId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "imageKey" TEXT NOT NULL,
    "thumbnailKey" TEXT,
    "gridType" "GridType" NOT NULL DEFAULT 'square',
    "gridCellSizePx" INTEGER NOT NULL DEFAULT 70,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "visibility" "Visibility" NOT NULL DEFAULT 'public',
    "importsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LibraryMap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemAdaptation" (
    "id" TEXT NOT NULL,
    "contentType" "ContentType" NOT NULL,
    "systemId" TEXT,
    "systemName" TEXT,
    "stats" JSONB NOT NULL DEFAULT '{}',
    "actions" JSONB NOT NULL DEFAULT '[]',
    "specialAbilities" JSONB NOT NULL DEFAULT '[]',
    "defenses" JSONB NOT NULL DEFAULT '{}',
    "lootTable" JSONB NOT NULL DEFAULT '[]',
    "creatureId" TEXT,
    "itemId" TEXT,
    "spellId" TEXT,

    CONSTRAINT "SystemAdaptation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketplaceLike" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarketplaceLike_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketplaceReview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketplaceReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "InviteCode_code_key" ON "InviteCode"("code");

-- CreateIndex
CREATE INDEX "InviteCode_creatorId_createdAt_idx" ON "InviteCode"("creatorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RpgSystem_slug_key" ON "RpgSystem"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "AttributeDefinition_systemId_key_key" ON "AttributeDefinition"("systemId", "key");

-- CreateIndex
CREATE INDEX "CharacterTemplate_ownerId_systemId_idx" ON "CharacterTemplate"("ownerId", "systemId");

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_inviteCode_key" ON "Campaign"("inviteCode");

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_privateLibraryId_key" ON "Campaign"("privateLibraryId");

-- CreateIndex
CREATE INDEX "CampaignImport_campaignId_contentType_idx" ON "CampaignImport"("campaignId", "contentType");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignImport_campaignId_contentType_contentId_key" ON "CampaignImport"("campaignId", "contentType", "contentId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignCharacter_campaignId_ownerId_key" ON "CampaignCharacter"("campaignId", "ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryEntry_characterId_importId_key" ON "InventoryEntry"("characterId", "importId");

-- CreateIndex
CREATE INDEX "JournalNote_characterId_pinned_updatedAt_idx" ON "JournalNote"("characterId", "pinned", "updatedAt");

-- CreateIndex
CREATE INDEX "Session_campaignId_status_idx" ON "Session"("campaignId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Session_campaignId_sessionNumber_key" ON "Session"("campaignId", "sessionNumber");

-- CreateIndex
CREATE INDEX "Scene_sessionId_isActive_idx" ON "Scene"("sessionId", "isActive");

-- CreateIndex
CREATE INDEX "Library_visibility_likesCount_idx" ON "Library"("visibility", "likesCount");

-- CreateIndex
CREATE INDEX "Library_systemId_visibility_idx" ON "Library"("systemId", "visibility");

-- CreateIndex
CREATE INDEX "LibraryCreature_libraryId_idx" ON "LibraryCreature"("libraryId");

-- CreateIndex
CREATE INDEX "LibraryItem_libraryId_category_idx" ON "LibraryItem"("libraryId", "category");

-- CreateIndex
CREATE INDEX "LibrarySpell_libraryId_idx" ON "LibrarySpell"("libraryId");

-- CreateIndex
CREATE INDEX "LibraryMap_libraryId_idx" ON "LibraryMap"("libraryId");

-- CreateIndex
CREATE UNIQUE INDEX "SystemAdaptation_creatureId_systemId_key" ON "SystemAdaptation"("creatureId", "systemId");

-- CreateIndex
CREATE UNIQUE INDEX "SystemAdaptation_itemId_systemId_key" ON "SystemAdaptation"("itemId", "systemId");

-- CreateIndex
CREATE UNIQUE INDEX "SystemAdaptation_spellId_systemId_key" ON "SystemAdaptation"("spellId", "systemId");

-- CreateIndex
CREATE UNIQUE INDEX "MarketplaceLike_contentType_contentId_userId_key" ON "MarketplaceLike"("contentType", "contentId", "userId");

-- CreateIndex
CREATE INDEX "MarketplaceReview_contentType_contentId_createdAt_idx" ON "MarketplaceReview"("contentType", "contentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MarketplaceReview_contentType_contentId_userId_key" ON "MarketplaceReview"("contentType", "contentId", "userId");

-- AddForeignKey
ALTER TABLE "InviteCode" ADD CONSTRAINT "InviteCode_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttributeDefinition" ADD CONSTRAINT "AttributeDefinition_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "RpgSystem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterTemplate" ADD CONSTRAINT "CharacterTemplate_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterTemplate" ADD CONSTRAINT "CharacterTemplate_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "RpgSystem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "RpgSystem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_privateLibraryId_fkey" FOREIGN KEY ("privateLibraryId") REFERENCES "Library"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignMember" ADD CONSTRAINT "CampaignMember_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignMember" ADD CONSTRAINT "CampaignMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignImport" ADD CONSTRAINT "CampaignImport_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignCharacter" ADD CONSTRAINT "CampaignCharacter_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignCharacter" ADD CONSTRAINT "CampaignCharacter_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "CharacterTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryEntry" ADD CONSTRAINT "InventoryEntry_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "CampaignCharacter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryEntry" ADD CONSTRAINT "InventoryEntry_importId_fkey" FOREIGN KEY ("importId") REFERENCES "CampaignImport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalNote" ADD CONSTRAINT "JournalNote_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "CampaignCharacter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionAttendee" ADD CONSTRAINT "SessionAttendee_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardState" ADD CONSTRAINT "BoardState_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardState" ADD CONSTRAINT "BoardState_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Scene" ADD CONSTRAINT "Scene_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Scene" ADD CONSTRAINT "Scene_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SceneToken" ADD CONSTRAINT "SceneToken_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "Scene"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Library" ADD CONSTRAINT "Library_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LibraryCreature" ADD CONSTRAINT "LibraryCreature_libraryId_fkey" FOREIGN KEY ("libraryId") REFERENCES "Library"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LibraryCreature" ADD CONSTRAINT "LibraryCreature_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "LibraryCreature"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LibraryItem" ADD CONSTRAINT "LibraryItem_libraryId_fkey" FOREIGN KEY ("libraryId") REFERENCES "Library"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LibrarySpell" ADD CONSTRAINT "LibrarySpell_libraryId_fkey" FOREIGN KEY ("libraryId") REFERENCES "Library"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LibraryMap" ADD CONSTRAINT "LibraryMap_libraryId_fkey" FOREIGN KEY ("libraryId") REFERENCES "Library"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SystemAdaptation" ADD CONSTRAINT "SystemAdaptation_creatureId_fkey" FOREIGN KEY ("creatureId") REFERENCES "LibraryCreature"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SystemAdaptation" ADD CONSTRAINT "SystemAdaptation_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "LibraryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SystemAdaptation" ADD CONSTRAINT "SystemAdaptation_spellId_fkey" FOREIGN KEY ("spellId") REFERENCES "LibrarySpell"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceLike" ADD CONSTRAINT "MarketplaceLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceReview" ADD CONSTRAINT "MarketplaceReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
