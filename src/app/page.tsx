import { Suspense } from "react";
import { io } from "next/cache";
import { prisma } from "@/lib/prisma";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-6 py-16">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Hackathon Starter</h1>
        <p className="mt-2 text-zinc-500">
          Next.js · TypeScript · Tailwind CSS · Prisma (SQLite)
        </p>
      </header>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Users</h2>
        <Suspense fallback={<p className="text-zinc-500">Loading...</p>}>
          <UserList />
        </Suspense>
      </section>
    </main>
  );
}

async function UserList() {
  // Cache Components: 요청 시점에 DB를 조회하도록 명시 (SQLite 드라이버는 동기 IO)
  await io();
  const users = await prisma.user.findMany({
    include: { posts: true },
    orderBy: { createdAt: "desc" },
  });

  if (users.length === 0) {
    return (
      <p className="text-zinc-500">
        데이터가 없습니다. <code>npm run db:seed</code>를 실행해 보세요.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {users.map((user) => (
        <li
          key={user.id}
          className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
        >
          <p className="font-medium">{user.name ?? "(no name)"}</p>
          <p className="text-sm text-zinc-500">{user.email}</p>
          <ul className="mt-2 list-inside list-disc text-sm">
            {user.posts.map((post) => (
              <li key={post.id}>{post.title}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
