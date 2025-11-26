import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, MessageSquare, Check, CheckCheck, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UserProfileDialog } from "./UserProfileDialog";

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  read: boolean;
}

interface ChatWindowProps {
  userId: string | undefined;
  selectedFriendId: string | null;
  onBack?: () => void;
}

export const ChatWindow = ({ userId, selectedFriendId, onBack }: ChatWindowProps) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [friendProfile, setFriendProfile] = useState<any>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [showProfileDialog, setShowProfileDialog] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (selectedFriendId && userId) {
      loadMessages();
      loadFriendProfile();
      subscribeToMessages();
      subscribeToTyping();
    }
  }, [selectedFriendId, userId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  const loadFriendProfile = async () => {
    if (!selectedFriendId) return;

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", selectedFriendId)
      .single();

    if (data) setFriendProfile(data);
  };

  const loadMessages = async () => {
    if (!userId || !selectedFriendId) return;

    const { data } = await supabase
      .from("messages")
      .select("*")
      .or(
        `and(sender_id.eq.${userId},receiver_id.eq.${selectedFriendId}),and(sender_id.eq.${selectedFriendId},receiver_id.eq.${userId})`
      )
      .order("created_at", { ascending: true });

    if (data) setMessages(data);

    // Mark messages as read
    await supabase
      .from("messages")
      .update({ read: true })
      .eq("receiver_id", userId)
      .eq("sender_id", selectedFriendId);
  };

  const subscribeToMessages = () => {
    if (!userId || !selectedFriendId) return;

    const channel = supabase
      .channel("messages")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const newMsg = payload.new as Message;
          if (
            (newMsg.sender_id === userId && newMsg.receiver_id === selectedFriendId) ||
            (newMsg.sender_id === selectedFriendId && newMsg.receiver_id === userId)
          ) {
            setMessages((prev) => [...prev, newMsg]);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const updatedMsg = payload.new as Message;
          if (
            (updatedMsg.sender_id === userId && updatedMsg.receiver_id === selectedFriendId) ||
            (updatedMsg.sender_id === selectedFriendId && updatedMsg.receiver_id === userId)
          ) {
            setMessages((prev) =>
              prev.map((msg) => (msg.id === updatedMsg.id ? updatedMsg : msg))
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const subscribeToTyping = () => {
    if (!userId || !selectedFriendId) return;

    const channel = supabase.channel(`typing:${userId}:${selectedFriendId}`);

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const friendPresence = state[selectedFriendId];
        if (friendPresence && friendPresence.length > 0) {
          const presenceData = friendPresence[0] as any;
          setIsTyping(presenceData?.typing === true);
        } else {
          setIsTyping(false);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const broadcastTyping = async (typing: boolean) => {
    if (!userId || !selectedFriendId) return;

    const channel = supabase.channel(`typing:${selectedFriendId}:${userId}`);
    await channel.subscribe();
    await channel.track({ typing, user_id: userId });
  };

  const handleTyping = () => {
    broadcastTyping(true);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      broadcastTyping(false);
    }, 2000);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !userId || !selectedFriendId) return;

    try {
      const { error } = await supabase.from("messages").insert({
        sender_id: userId,
        receiver_id: selectedFriendId,
        content: newMessage.trim(),
      });

      if (error) throw error;

      setNewMessage("");
      broadcastTyping(false);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to send message",
      });
    }
  };

  if (!selectedFriendId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-background">
        <div className="text-center space-y-4 animate-fade-in">
          <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center">
            <MessageSquare className="h-8 w-8 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-lg font-semibold mb-1">No chat selected</h3>
            <p className="text-sm text-muted-foreground">
              Choose a friend to start chatting
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-background">
      {/* Chat Header */}
      <div className="flex-none p-3 sm:p-4 border-b border-border bg-card shadow-sm">
        <div className="flex items-center gap-2 sm:gap-3">
          {onBack && (
            <Button variant="ghost" size="icon" onClick={onBack} className="flex-none h-8 w-8 sm:h-10 sm:w-10">
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          )}
          <button
            onClick={() => setShowProfileDialog(true)}
            className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 hover:opacity-80 transition-opacity"
          >
            <Avatar className="w-9 h-9 sm:w-10 sm:h-10 flex-none ring-2 ring-primary/20 hover:ring-primary/40 transition-all">
              <AvatarImage src={friendProfile?.avatar_url || undefined} />
              <AvatarFallback className="bg-gradient-primary text-primary-foreground font-semibold text-sm">
                {friendProfile?.username?.[0]?.toUpperCase() || "?"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 text-left">
              <h2 className="text-sm sm:text-base font-semibold truncate">{friendProfile?.username}</h2>
              <p className="text-xs text-muted-foreground truncate">@{friendProfile?.unique_id}</p>
            </div>
          </button>
        </div>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-3 sm:p-4">
        <div className="space-y-3 sm:space-y-4">
          {messages.map((message) => {
            const isOwn = message.sender_id === userId;
            return (
              <div
                key={message.id}
                className={`flex ${isOwn ? "justify-end" : "justify-start"} animate-slide-up`}
              >
                <div
                  className={`max-w-[80%] sm:max-w-[70%] rounded-2xl px-3 py-2 sm:px-4 shadow-sm ${
                    isOwn
                      ? "bg-gradient-primary text-primary-foreground"
                      : "bg-card border border-border"
                  }`}
                >
                  <p className="text-sm break-words">{message.content}</p>
                  <div className={`flex items-center gap-1 mt-1 ${
                      isOwn ? "text-primary-foreground/70" : "text-muted-foreground"
                    }`}>
                    <p className="text-xs">
                      {format(new Date(message.created_at), "p")}
                    </p>
                    {isOwn && (
                      <span className="ml-1">
                        {message.read ? (
                          <CheckCheck className="h-3 w-3" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      {/* Typing Indicator */}
      {isTyping && (
        <div className="flex-none px-3 sm:px-4 py-2 text-xs sm:text-sm text-muted-foreground italic animate-pulse">
          {friendProfile?.username} is typing...
        </div>
      )}

      {/* Message Input */}
      <form onSubmit={handleSendMessage} className="flex-none p-3 sm:p-4 border-t border-border bg-card shadow-sm">
        <div className="flex gap-2">
          <Input
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              handleTyping();
            }}
            placeholder="Type a message..."
            className="flex-1 rounded-full text-sm sm:text-base"
          />
          <Button type="submit" size="icon" className="bg-gradient-primary rounded-full shadow-glow h-9 w-9 sm:h-10 sm:w-10">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>

      {/* Profile Dialog */}
      {selectedFriendId && (
        <UserProfileDialog
          open={showProfileDialog}
          onOpenChange={setShowProfileDialog}
          userId={selectedFriendId}
        />
      )}
    </div>
  );
};
