-- New notification types for direct social interactions: article and community
-- post votes, community post comments/replies, and incoming join requests.
-- Values are appended so existing rows keep their stored enum value.
ALTER TABLE `notifications`
    MODIFY `notification_type` ENUM(
        'FRIEND_REQUEST',
        'FRIEND_ACCEPTED',
        'ARTICLE_VOTE',
        'ARTICLE_COMMENT',
        'COMMUNITY_INVITATION',
        'COMMUNITY_POST_APPROVED',
        'COMMUNITY_POST_REJECTED',
        'NEW_MESSAGE',
        'CHALLENGE_AVAILABLE',
        'CHALLENGE_COMPLETED',
        'BADGE_EARNED',
        'SYSTEM',
        'COMMUNITY_JOIN_APPROVED',
        'COMMUNITY_POST_CREATED',
        'ARTICLE_UPVOTE',
        'ARTICLE_DOWNVOTE',
        'COMMUNITY_POST_UPVOTE',
        'COMMUNITY_POST_DOWNVOTE',
        'COMMUNITY_POST_COMMENT',
        'COMMUNITY_JOIN_REQUEST'
    ) NOT NULL;
