import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  runTransaction,
  writeBatch,
  increment
} from 'firebase/firestore';

const app = express();
const PORT = 3000;

app.use(express.json());

// Load Firebase Config
let db: any;
try {
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const firebaseApp = initializeApp(firebaseConfig);
    db = getFirestore(firebaseApp);
    console.log('Firebase initialized successfully with config from applet config.');
  } else {
    console.error('firebase-applet-config.json not found!');
  }
} catch (error) {
  console.error('Failed to initialize Firebase:', error);
}

// Helper to ensure database is ready
const checkDb = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!db) {
    return res.status(500).json({ error: 'Database is not initialized yet. Please check server logs.' });
  }
  next();
};

// Seed initial data if database is empty
async function seedInitialData() {
  if (!db) return;
  try {
    const usersCol = collection(db, 'users');
    const snapshot = await getDocs(query(usersCol, orderBy('createdAt', 'desc')));
    if (snapshot.empty) {
      console.log('Database is empty. Seeding initial test users and posts...');
      
      const seedUsers = [
        {
          id: 'alice',
          username: 'alice',
          displayName: 'Alice Smith',
          bio: 'Travel photographer & coffee enthusiast ☕️📸',
          avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
          followersCount: 2,
          followingCount: 1,
          createdAt: Date.now() - 1000 * 60 * 60 * 24 * 3 // 3 days ago
        },
        {
          id: 'bob',
          username: 'bob',
          displayName: 'Bob Jones',
          bio: 'Building the future of web dev! Express + React 🚀',
          avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
          followersCount: 1,
          followingCount: 2,
          createdAt: Date.now() - 1000 * 60 * 60 * 24 * 2 // 2 days ago
        },
        {
          id: 'charlie',
          username: 'charlie',
          displayName: 'Charlie Green',
          bio: 'Just a happy-go-lucky coder who loves design 🎨',
          avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150',
          followersCount: 1,
          followingCount: 1,
          createdAt: Date.now() - 1000 * 60 * 60 * 24 * 1 // 1 day ago
        }
      ];

      for (const u of seedUsers) {
        await setDoc(doc(db, 'users', u.id), u);
      }

      // Seed follows
      // Alice follows Bob
      // Bob follows Alice, Charlie
      // Charlie follows Bob
      const follows = [
        { followerId: 'alice', followingId: 'bob' },
        { followerId: 'bob', followingId: 'alice' },
        { followerId: 'bob', followingId: 'charlie' },
        { followerId: 'charlie', followingId: 'bob' }
      ];

      for (const f of follows) {
        await setDoc(doc(db, 'follows', `${f.followerId}_${f.followingId}`), f);
      }

      // Seed posts
      const seedPosts = [
        {
          id: 'post_1',
          userId: 'alice',
          username: 'alice',
          displayName: 'Alice Smith',
          avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
          content: 'Just captured this beautiful sunrise during my early morning run. The world is full of wonders! 🌅✨',
          imageUrl: 'https://images.unsplash.com/photo-1475924156734-496f6cac6ec1?w=600',
          likesCount: 2,
          commentsCount: 2,
          createdAt: Date.now() - 1000 * 60 * 60 * 12 // 12 hours ago
        },
        {
          id: 'post_2',
          userId: 'bob',
          username: 'bob',
          displayName: 'Bob Jones',
          avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
          content: 'Working on a new mini social media platform using React and Express. Vite is blazing fast! Anyone else loving tailwind v4? 💻🔥',
          likesCount: 1,
          commentsCount: 1,
          createdAt: Date.now() - 1000 * 60 * 60 * 6 // 6 hours ago
        }
      ];

      for (const p of seedPosts) {
        await setDoc(doc(db, 'posts', p.id), p);
      }

      // Seed likes
      // Alice and Bob like post_1
      // Charlie likes post_2
      const likes = [
        { userId: 'alice', postId: 'post_1' },
        { userId: 'bob', postId: 'post_1' },
        { userId: 'charlie', postId: 'post_2' }
      ];

      for (const l of likes) {
        await setDoc(doc(db, 'likes', `${l.userId}_${l.postId}`), l);
      }

      // Seed comments
      const seedComments = [
        {
          id: 'comment_1',
          postId: 'post_1',
          userId: 'bob',
          username: 'bob',
          displayName: 'Bob Jones',
          avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
          content: 'Absolutely beautiful photo Alice! Where did you take this? 📸',
          createdAt: Date.now() - 1000 * 60 * 60 * 11
        },
        {
          id: 'comment_2',
          postId: 'post_1',
          userId: 'alice',
          username: 'alice',
          displayName: 'Alice Smith',
          avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
          content: 'Thanks Bob! It was at the East Coast Trail, highly recommend visiting! 🌲🧗‍♀️',
          createdAt: Date.now() - 1000 * 60 * 60 * 10
        },
        {
          id: 'comment_3',
          postId: 'post_2',
          userId: 'charlie',
          username: 'charlie',
          displayName: 'Charlie Green',
          avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150',
          content: 'Keep up the awesome work Bob! Can\'t wait to see the final app! 🚀',
          createdAt: Date.now() - 1000 * 60 * 60 * 5
        }
      ];

      for (const c of seedComments) {
        await setDoc(doc(db, 'comments', c.id), c);
      }

      console.log('Seeding completed successfully!');
    }
  } catch (error) {
    console.error('Error seeding data:', error);
  }
}

// Try seeding
setTimeout(() => {
  seedInitialData();
}, 2000);

// --- API ROUTES ---

// 1. Users API

// Get all users
app.get('/api/users', checkDb, async (req, res) => {
  try {
    const usersCol = collection(db, 'users');
    const snapshot = await getDocs(query(usersCol, orderBy('createdAt', 'desc')));
    const usersList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(usersList);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get user profile with stats and optionally check if current logged-in user follows them
app.get('/api/users/:userId', checkDb, async (req, res) => {
  const { userId } = req.params;
  const { currentUserId } = req.query; // to check follow status
  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    if (!userDoc.exists()) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userData = userDoc.data();
    let isFollowing = false;

    if (currentUserId && typeof currentUserId === 'string' && currentUserId !== userId) {
      const followDoc = await getDoc(doc(db, 'follows', `${currentUserId}_${userId}`));
      isFollowing = followDoc.exists();
    }

    res.json({
      ...userData,
      isFollowing
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create or update user profile
app.post('/api/users', checkDb, async (req, res) => {
  const { id, username, displayName, bio, avatarUrl } = req.body;
  if (!id || !username || !displayName) {
    return res.status(400).json({ error: 'id, username, and displayName are required.' });
  }

  try {
    const userRef = doc(db, 'users', id);
    const existingDoc = await getDoc(userRef);
    
    let profileData: any = {
      id,
      username: username.toLowerCase().trim(),
      displayName,
      bio: bio || '',
      avatarUrl: avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${username}`,
    };

    if (existingDoc.exists()) {
      // Update
      const current = existingDoc.data();
      profileData = {
        ...current,
        ...profileData,
      };
      await setDoc(userRef, profileData);
    } else {
      // Create new
      profileData = {
        ...profileData,
        followersCount: 0,
        followingCount: 0,
        createdAt: Date.now()
      };
      await setDoc(userRef, profileData);
    }

    res.json(profileData);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Follows API

// Follow or Unfollow user
app.post('/api/users/:userId/follow', checkDb, async (req, res) => {
  const { userId: followingId } = req.params;
  const { followerId } = req.body;

  if (!followerId) {
    return res.status(400).json({ error: 'followerId is required in body.' });
  }
  if (followerId === followingId) {
    return res.status(400).json({ error: 'You cannot follow yourself.' });
  }

  try {
    const followDocId = `${followerId}_${followingId}`;
    const followRef = doc(db, 'follows', followDocId);
    const followerRef = doc(db, 'users', followerId);
    const followingRef = doc(db, 'users', followingId);

    let isFollowingNow = false;

    await runTransaction(db, async (transaction) => {
      const followDoc = await transaction.get(followRef);
      const followerDoc = await transaction.get(followerRef);
      const followingDoc = await transaction.get(followingRef);

      if (!followerDoc.exists() || !followingDoc.exists()) {
        throw new Error('Follower or Following user does not exist.');
      }

      if (followDoc.exists()) {
        // Unfollow
        transaction.delete(followRef);
        transaction.update(followerRef, { followingCount: increment(-1) });
        transaction.update(followingRef, { followersCount: increment(-1) });
        isFollowingNow = false;
      } else {
        // Follow
        transaction.set(followRef, { followerId, followingId, createdAt: Date.now() });
        transaction.update(followerRef, { followingCount: increment(1) });
        transaction.update(followingRef, { followersCount: increment(1) });
        isFollowingNow = true;
      }
    });

    res.json({ following: isFollowingNow });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get followers of a user
app.get('/api/users/:userId/followers', checkDb, async (req, res) => {
  const { userId } = req.params;
  try {
    const followsCol = collection(db, 'follows');
    const snapshot = await getDocs(query(followsCol, where('followingId', '==', userId)));
    
    const followerIds = snapshot.docs.map(doc => doc.data().followerId);
    if (followerIds.length === 0) {
      return res.json([]);
    }

    const usersCol = collection(db, 'users');
    const usersSnapshot = await getDocs(usersCol);
    const followers = usersSnapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter((u: any) => followerIds.includes(u.id));

    res.json(followers);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get who the user is following
app.get('/api/users/:userId/following', checkDb, async (req, res) => {
  const { userId } = req.params;
  try {
    const followsCol = collection(db, 'follows');
    const snapshot = await getDocs(query(followsCol, where('followerId', '==', userId)));
    
    const followingIds = snapshot.docs.map(doc => doc.data().followingId);
    if (followingIds.length === 0) {
      return res.json([]);
    }

    const usersCol = collection(db, 'users');
    const usersSnapshot = await getDocs(usersCol);
    const following = usersSnapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter((u: any) => followingIds.includes(u.id));

    res.json(following);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});


// 3. Posts & Feed API

// Get posts (all, or optionally filtered by userId or feed of followed users)
app.get('/api/posts', checkDb, async (req, res) => {
  const { userId, feedForUserId } = req.query;
  try {
    const postsCol = collection(db, 'posts');
    let q = query(postsCol, orderBy('createdAt', 'desc'));

    if (userId && typeof userId === 'string') {
      q = query(postsCol, where('userId', '==', userId), orderBy('createdAt', 'desc'));
    }

    const snapshot = await getDocs(q);
    let postsList: any[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Filter for customized feed if feedForUserId is specified
    if (feedForUserId && typeof feedForUserId === 'string') {
      // Find following IDs
      const followsCol = collection(db, 'follows');
      const followSnapshot = await getDocs(query(followsCol, where('followerId', '==', feedForUserId)));
      const followingIds = followSnapshot.docs.map(d => d.data().followingId);
      
      // Include own posts in the feed too
      followingIds.push(feedForUserId);

      postsList = postsList.filter(post => followingIds.includes(post.userId));
    }

    // Check if liked by user
    const { currentUserId } = req.query;
    if (currentUserId && typeof currentUserId === 'string') {
      const likesCol = collection(db, 'likes');
      const likesSnapshot = await getDocs(query(likesCol, where('userId', '==', currentUserId)));
      const likedPostIds = new Set(likesSnapshot.docs.map(d => d.data().postId));
      
      postsList = postsList.map(post => ({
        ...post,
        isLikedByMe: likedPostIds.has(post.id)
      }));
    }

    res.json(postsList);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new post
app.post('/api/posts', checkDb, async (req, res) => {
  const { userId, content, imageUrl } = req.body;
  if (!userId || !content) {
    return res.status(400).json({ error: 'userId and content are required.' });
  }

  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    if (!userDoc.exists()) {
      return res.status(404).json({ error: 'User profile not found.' });
    }
    const userData = userDoc.data();

    const newPostId = `post_${Date.now()}`;
    const newPost = {
      id: newPostId,
      userId,
      username: userData.username,
      displayName: userData.displayName,
      avatarUrl: userData.avatarUrl,
      content,
      imageUrl: imageUrl || '',
      likesCount: 0,
      commentsCount: 0,
      createdAt: Date.now()
    };

    await setDoc(doc(db, 'posts', newPostId), newPost);
    res.status(201).json(newPost);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Like / Unlike post
app.post('/api/posts/:postId/like', checkDb, async (req, res) => {
  const { postId } = req.params;
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'userId is required.' });
  }

  try {
    const likeDocId = `${userId}_${postId}`;
    const likeRef = doc(db, 'likes', likeDocId);
    const postRef = doc(db, 'posts', postId);

    let isLikedNow = false;

    await runTransaction(db, async (transaction) => {
      const likeDoc = await transaction.get(likeRef);
      const postDoc = await transaction.get(postRef);

      if (!postDoc.exists()) {
        throw new Error('Post does not exist.');
      }

      if (likeDoc.exists()) {
        // Unlike
        transaction.delete(likeRef);
        transaction.update(postRef, { likesCount: increment(-1) });
        isLikedNow = false;
      } else {
        // Like
        transaction.set(likeRef, { userId, postId, createdAt: Date.now() });
        transaction.update(postRef, { likesCount: increment(1) });
        isLikedNow = true;
      }
    });

    res.json({ liked: isLikedNow });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});


// 4. Comments API

// Get comments for a post
app.get('/api/posts/:postId/comments', checkDb, async (req, res) => {
  const { postId } = req.params;
  try {
    const commentsCol = collection(db, 'comments');
    const q = query(commentsCol, where('postId', '==', postId), orderBy('createdAt', 'asc'));
    const snapshot = await getDocs(q);
    const commentsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(commentsList);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Add a comment to a post
app.post('/api/posts/:postId/comments', checkDb, async (req, res) => {
  const { postId } = req.params;
  const { userId, content } = req.body;

  if (!userId || !content) {
    return res.status(400).json({ error: 'userId and content are required.' });
  }

  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    if (!userDoc.exists()) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const userData = userDoc.data();

    const postRef = doc(db, 'posts', postId);
    const postDoc = await getDoc(postRef);
    if (!postDoc.exists()) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    const commentId = `comment_${Date.now()}`;
    const newComment = {
      id: commentId,
      postId,
      userId,
      username: userData.username,
      displayName: userData.displayName,
      avatarUrl: userData.avatarUrl,
      content,
      createdAt: Date.now()
    };

    // Use batch or simple set + update
    const batch = writeBatch(db);
    batch.set(doc(db, 'comments', commentId), newComment);
    batch.update(postRef, { commentsCount: increment(1) });
    await batch.commit();

    res.status(201).json(newComment);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Serve frontend assets & start server
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Express server running on http://localhost:${PORT}`);
  });
}

startServer();
