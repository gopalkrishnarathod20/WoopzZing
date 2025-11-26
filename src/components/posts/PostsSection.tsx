import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Eye } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CameraCapture } from "./CameraCapture";
import { PostsViewer } from "./PostsViewer";
import { useToast } from "@/hooks/use-toast";

interface Post {
  id: string;
  user_id: string;
  image_url: string;
  filter: string | null;
  created_at: string;
  expires_at: string;
}

interface UserWithPost {
  userId: string;
  username: string;
  latestPostTime: string;
}

interface PostsSectionProps {
  userId: string | undefined;
  friends: Array<{ id: string; username: string }>;
}

export const PostsSection = ({ userId, friends }: PostsSectionProps) => {
  const [showCamera, setShowCamera] = useState(false);
  const [showViewer, setShowViewer] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [usersWithPosts, setUsersWithPosts] = useState<UserWithPost[]>([]);
  const [hasOwnPost, setHasOwnPost] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (userId) {
      loadPosts();
      subscribeToPosts();
    }
  }, [userId, friends]);

  const loadPosts = async () => {
    if (!userId) return;

    const friendIds = friends.map((f) => f.id);
    const allUserIds = [userId, ...friendIds];

    const { data: posts } = await supabase
      .from("posts")
      .select("*")
      .in("user_id", allUserIds)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (posts) {
      const userPostMap = new Map<string, UserWithPost>();
      
      posts.forEach((post) => {
        if (!userPostMap.has(post.user_id)) {
          const user = post.user_id === userId 
            ? { id: userId, username: "You" }
            : friends.find((f) => f.id === post.user_id);
          
          if (user) {
            userPostMap.set(post.user_id, {
              userId: post.user_id,
              username: user.username,
              latestPostTime: post.created_at,
            });
          }
        }
      });

      setUsersWithPosts(Array.from(userPostMap.values()));
      setHasOwnPost(posts.some((p) => p.user_id === userId));
    }
  };

  const subscribeToPosts = () => {
    const channel = supabase
      .channel("posts")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "posts" },
        () => {
          loadPosts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const handleCapture = async (imageBlob: Blob, caption: string, sticker: string | null) => {
    if (!userId) return;

    try {
      const fileName = `${userId}-${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("posts")
        .upload(fileName, imageBlob);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("posts")
        .getPublicUrl(fileName);

      const { error: insertError } = await supabase.from("posts").insert({
        user_id: userId,
        image_url: publicUrl,
        filter: null,
        caption: caption || null,
      });

      if (insertError) throw insertError;

      toast({
        title: "Post shared!",
        description: "Your post will be visible for 24 hours.",
      });

      setShowCamera(false);
      loadPosts();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to share post. Please try again.",
      });
    }
  };

  const handleViewPost = (userId: string) => {
    setSelectedUserId(userId);
    setShowViewer(true);
  };

  return (
    <>
      <div className="p-3 sm:p-4 border-b border-border">
        <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-2">
          {/* Your Post */}
          <button
            onClick={() =>
              hasOwnPost ? handleViewPost(userId!) : setShowCamera(true)
            }
            className="flex flex-col items-center gap-1.5 sm:gap-2 min-w-[60px] sm:min-w-[70px] group"
          >
            <div
              className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full ${
                hasOwnPost
                  ? "bg-gradient-primary p-[2px]"
                  : "border-2 border-dashed border-muted-foreground/50"
              } transition-all group-hover:scale-105`}
            >
              <Avatar className="w-full h-full">
                <AvatarFallback className="bg-muted">
                  {hasOwnPost ? (
                    <Eye className="h-5 w-5 sm:h-6 sm:w-6 text-muted-foreground" />
                  ) : (
                    <Plus className="h-5 w-5 sm:h-6 sm:w-6 text-muted-foreground" />
                  )}
                </AvatarFallback>
              </Avatar>
            </div>
            <span className="text-[10px] sm:text-xs font-medium">
              {hasOwnPost ? "Your Post" : "Add Post"}
            </span>
          </button>

          {/* Friends' Posts */}
          {usersWithPosts
            .filter((u) => u.userId !== userId)
            .map((user) => (
              <button
                key={user.userId}
                onClick={() => handleViewPost(user.userId)}
                className="flex flex-col items-center gap-1.5 sm:gap-2 min-w-[60px] sm:min-w-[70px] group"
              >
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-primary p-[2px] transition-all group-hover:scale-105">
                  <Avatar className="w-full h-full border-2 border-background">
                    <AvatarFallback className="bg-muted font-semibold text-sm">
                      {user.username.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </div>
                <span className="text-[10px] sm:text-xs font-medium truncate max-w-[60px] sm:max-w-[70px]">
                  {user.username}
                </span>
              </button>
            ))}
        </div>
      </div>

      {showCamera && (
        <CameraCapture
          onCapture={handleCapture}
          onClose={() => setShowCamera(false)}
        />
      )}

      {showViewer && (
        <PostsViewer
          open={showViewer}
          onOpenChange={setShowViewer}
          initialUserId={selectedUserId}
          userId={userId}
          friends={friends}
        />
      )}
    </>
  );
};
