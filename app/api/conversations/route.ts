import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readConversationFromR2 } from "@/lib/chatR2";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;

    const conversations = await prisma.conversation.findMany({
      where: {
        OR: [
          { touristId: userId },
          { guideId: userId },
        ],
      },
      include: {
        tourist: { select: { id: true, name: true, avatar: true } },
        guide: { select: { id: true, name: true, avatar: true } },
        gig: { select: { id: true, title: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { lastMessageAt: "desc" },
    });

    const result = await Promise.all(
      conversations.map(async (c: any) => {
        const isTourist = c.touristId === userId;
        const otherParticipant = isTourist ? c.guide : c.tourist;

        let lastMsg = c.messages[0] || null;
        try {
          const r2Msgs = await readConversationFromR2(c.id);
          if (r2Msgs.length > 0) {
            lastMsg = r2Msgs[r2Msgs.length - 1];
          }
        } catch {
          // Keep DB fallback if R2 read fails
        }

        return {
          id: c.id,
          otherParticipant: {
            ...otherParticipant,
            role: isTourist ? "GUIDE" : "TOURIST",
          },
          gig: c.gig,
          lastMessage: lastMsg,
          unreadCount: 0,
          updatedAt: c.lastMessageAt || c.createdAt,
        };
      })
    );

    return NextResponse.json({ conversations: result });
  } catch (error) {
    console.error("Conversations GET error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { touristId, guideId, gigId, bookingId } = body;

    if (!touristId || !guideId) {
      return NextResponse.json(
        { message: "touristId and guideId are required" },
        { status: 400 }
      );
    }

    // Check if conversation already exists
    const existing = await prisma.conversation.findFirst({
      where: { touristId, guideId },
    });

    if (existing) {
      return NextResponse.json({ conversation: existing });
    }

    const conversation = await prisma.conversation.create({
      data: {
        touristId,
        guideId,
        gigId: gigId || null,
        bookingId: bookingId || null,
      },
    });

    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error) {
    console.error("Conversations POST error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
