import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Send, Camera, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface Reply {
  id: string;
  user_id: string;
  content: string | null;
  image_url: string | null;
  created_at: string;
  profile: {
    username: string;
    avatar_url: string | null;
  };
}

interface PostRepliesProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  postId: string;
  postOwnerId: string;
  userId: string;
}

export const PostReplies = ({
  open,
  onOpenChange,
  postId,
  postOwnerId,
  userId,
}: PostRepliesProps) => {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [newReply, setNewReply] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      loadReplies();
      subscribeToReplies();
    }
  }, [open, postId]);

  useEffect(() => {
    scrollToBottom();
  }, [replies]);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  const loadReplies = async () => {
    const { data } = await supabase
      .from("post_replies")
      .select(
        `
        *,
        profile:profiles!post_replies_user_id_fkey(username, avatar_url)
      `
      )
      .eq("post_id", postId)
      .order("created_at", { ascending: true });

    if (data) {
      setReplies(data as any);
    }
  };

  const subscribeToReplies = () => {
    const channel = supabase
      .channel(`post-replies-${postId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "post_replies",
          filter: `post_id=eq.${postId}`,
        },
        () => {
          loadReplies();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedImage(e.target.files[0]);
    }
  };

  const handleSendReply = async () => {
    if (!newReply.trim() && !selectedImage) return;

    setUploading(true);

    try {
      let imageUrl = null;

      if (selectedImage) {
        const fileName = `${userId}-${Date.now()}-${selectedImage.name}`;
        const { error: uploadError } = await supabase.storage
          .from("posts")
          .upload(`replies/${fileName}`, selectedImage);

        if (uploadError) throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage.from("posts").getPublicUrl(`replies/${fileName}`);

        imageUrl = publicUrl;
      }

      const { error } = await supabase.from("post_replies").insert({
        post_id: postId,
        user_id: userId,
        content: newReply.trim() || null,
        image_url: imageUrl,
      });

      if (error) throw error;

      setNewReply("");
      setSelectedImage(null);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to send reply. Please try again.",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] p-0">
        <DialogHeader className="p-4 border-b border-border">
          <DialogTitle>Post Replies</DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1 p-4 max-h-[50vh]">
          <div className="space-y-4">
            {replies.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No replies yet. Be the first to reply!
              </p>
            ) : (
              replies.map((reply) => {
                const isOwn = reply.user_id === userId;
                return (
                  <div
                    key={reply.id}
                    className={`flex ${isOwn ? "justify-end" : "justify-start"}`}
                  >
                    <div className={`flex gap-2 max-w-[80%] ${isOwn ? "flex-row-reverse" : ""}`}>
                      <Avatar className="w-8 h-8 flex-shrink-0">
                        <AvatarImage src={reply.profile?.avatar_url || undefined} />
                        <AvatarFallback className="text-xs">
                          {reply.profile?.username?.charAt(0).toUpperCase() || "?"}
                        </AvatarFallback>
                      </Avatar>

                      <div
                        className={`rounded-2xl px-4 py-2 ${
                          isOwn
                            ? "bg-gradient-primary text-primary-foreground"
                            : "bg-card border border-border"
                        }`}
                      >
                        <p className="text-xs font-semibold mb-1">
                          {reply.profile?.username || "Unknown"}
                        </p>

                        {reply.image_url && (
                          <img
                            src={reply.image_url}
                            alt="Reply"
                            className="rounded-lg max-w-[200px] mb-2"
                          />
                        )}

                        {reply.content && (
                          <p className="text-sm break-words">{reply.content}</p>
                        )}

                        <p
                          className={`text-xs mt-1 ${
                            isOwn ? "text-primary-foreground/70" : "text-muted-foreground"
                          }`}
                        >
                          {formatDistanceToNow(new Date(reply.created_at), {
                            addSuffix: true,
                          })}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={scrollRef} />
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border">
          {selectedImage && (
            <div className="mb-2 relative inline-block">
              <img
                src={URL.createObjectURL(selectedImage)}
                alt="Selected"
                className="h-20 rounded-lg"
              />
              <Button
                size="icon"
                variant="ghost"
                className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-background"
                onClick={() => setSelectedImage(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}

          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
            <Button
              size="icon"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              <Camera className="h-4 w-4" />
            </Button>
            <Input
              value={newReply}
              onChange={(e) => setNewReply(e.target.value)}
              placeholder="Type a reply..."
              className="flex-1"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendReply();
                }
              }}
              disabled={uploading}
            />
            <Button
              size="icon"
              onClick={handleSendReply}
              disabled={uploading || (!newReply.trim() && !selectedImage)}
              className="bg-gradient-primary"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
