import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkMessageForPhishing } from "@/lib/chatSecurity";
import {
  appendConversationMessageToR2,
  isConversationExpired,
  purgeConversationFromR2,
  readConversationFromR2,
  type R2ChatMessage,
} from "@/lib/chatR2";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const conversationId = id;

    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        OR: [{ touristId: userId }, { guideId: userId }],
      },
      include: {
        booking: { select: { id: true, status: true } },
        tourist: { select: { id: true, name: true, avatar: true } },
        guide: { select: { id: true, name: true, avatar: true } },
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { message: "Conversation not found" },
        { status: 404 }
      );
    }

    // Enforce 14-day (no booking) / 30-day (completed) auto-delete policy unless active/disputed
    const bookingStatus = conversation.booking?.status;
    const hasActiveOrDisputed = Boolean(
      bookingStatus &&
        ["PENDING", "CONFIRMED", "PAID", "IN_PROGRESS", "DISPUTED"].includes(
          bookingStatus
        )
    );
    const expired = isConversationExpired({
      lastMessageAt: conversation.lastMessageAt,
      hasActiveOrDisputedBooking: hasActiveOrDisputed,
      hasAnyBooking: Boolean(conversation.bookingId),
    });

    if (expired) {
      await purgeConversationFromR2(conversationId).catch(() => {});
      return NextResponse.json({
        messages: [],
        total: 0,
        page: 1,
        totalPages: 1,
        expired: true,
      });
    }

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);

    // Read messages from Cloudflare R2 (with fallback to any legacy DB rows)
    let r2Messages = await readConversationFromR2(conversationId);
    if (r2Messages.length === 0) {
      const legacy = await prisma.message.findMany({
        where: { conversationId },
        orderBy: { createdAt: "asc" },
        take: limit,
        include: {
          sender: { select: { id: true, name: true, avatar: true } },
        },
      });
      r2Messages = legacy.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        senderId: m.senderId,
        content: m.content,
        type: m.type,
        mediaUrl: m.mediaUrl,
        isRead: m.isRead,
        createdAt: m.createdAt.toISOString(),
        sender: m.sender,
      }));
    }

    // Hydrate sender info for R2 messages
    const participantMap = new Map([
      [conversation.tourist.id, conversation.tourist],
      [conversation.guide.id, conversation.guide],
    ]);
    const hydrated = r2Messages.map((m) => ({
      ...m,
      sender: m.sender || participantMap.get(m.senderId) || {
        id: m.senderId,
        name: "User",
        avatar: null,
      },
    }));

    const total = hydrated.length;
    const start = Math.max(0, total - page * limit);
    const paged = hydrated.slice(start, start + limit);

    return NextResponse.json({
      messages: paged,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error("Messages GET error:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const conversationId = id;

    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        OR: [{ touristId: userId }, { guideId: userId }],
      },
      include: {
        tourist: { select: { id: true, name: true, avatar: true } },
        guide: { select: { id: true, name: true, avatar: true } },
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { message: "Conversation not found" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const { content = "", type = "TEXT", mediaUrl = null } = body;

    if (!content && !mediaUrl) {
      return NextResponse.json(
        { message: "content or mediaUrl is required" },
        { status: 400 }
      );
    }

    // Server-side anti-phishing & external link check
    const phishingCheck = checkMessageForPhishing(String(content || ""));
    if (!phishingCheck.safe) {
      return NextResponse.json(
        {
          blocked: true,
          message: phishingCheck.reason || "Suspected phishing link blocked.",
        },
        { status: 400 }
      );
    }

    const senderObj =
      conversation.tourist.id === userId
        ? conversation.tourist
        : conversation.guide;

    const newMessage: R2ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      conversationId,
      senderId: userId,
      content: String(content || ""),
      type,
      mediaUrl: mediaUrl || null,
      isRead: false,
      createdAt: new Date().toISOString(),
      sender: senderObj,
    };

    // Store message in Cloudflare R2 (never bloating PostgreSQL messages table)
    await appendConversationMessageToR2(conversationId, newMessage);

    await prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    });

    return NextResponse.json({ message: newMessage }, { status: 201 });
  } catch (error) {
    console.error("Messages POST error:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
