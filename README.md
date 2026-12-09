# Hackathon Starter

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS v4 · Prisma 7 (SQLite)

## 빠른 시작

```bash
npm install                 # postinstall에서 prisma generate 자동 실행
npm run dev                 # http://localhost:3000
```

> 현재 앱은 DB를 사용하지 않으므로 환경변수 없이 빌드·배포됩니다.
> Prisma는 설치·설정만 되어 있고, DB가 필요해지면 아래 순서로 활성화하세요:
> `cp .env.example .env` → `npm run db:migrate` → `npm run db:seed`
> (배포 환경에서는 SQLite 파일 대신 Postgres 등 호스팅 DB를 사용해야 합니다.)

## 스크립트

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` / `npm start` | 프로덕션 빌드 / 실행 |
| `npm run lint` | ESLint |
| `npm run db:migrate` | 스키마 변경 후 마이그레이션 생성·적용 (`-- --name 이름`) |
| `npm run db:push` | 마이그레이션 없이 스키마를 DB에 바로 반영 (빠른 프로토타이핑용) |
| `npm run db:generate` | Prisma Client 재생성 |
| `npm run db:seed` | `prisma/seed.ts` 실행 |
| `npm run db:studio` | Prisma Studio (DB GUI) |
| `npm run db:reset` | DB 초기화 후 마이그레이션·시드 재실행 |

## 구조

```
prisma/
  schema.prisma      # 데이터 모델 (User, Post 예시)
  seed.ts            # 시드 데이터
  migrations/
prisma.config.ts     # Prisma 7 설정 (DB URL, 시드 명령)
src/
  app/               # App Router 페이지
  lib/prisma.ts      # PrismaClient 싱글톤 (better-sqlite3 어댑터)
  generated/prisma/  # 생성된 Prisma Client (git 제외)
```

## 참고

- Prisma Client는 `@/generated/prisma/client`에서 import 하고, 앱 코드에서는 `@/lib/prisma`의 `prisma` 인스턴스를 사용하세요.
- 스키마 변경 후에는 `npm run db:migrate` → `npm run db:generate` 순서로 실행합니다 (Prisma 7은 migrate 시 Client를 자동 생성하지 않습니다).
- Cache Components가 켜져 있어 `export const dynamic` 같은 route segment config는 사용할 수 없습니다. DB를 조회하는 서버 컴포넌트는 `<Suspense>`로 감싸고 `await io()`(from `next/cache`)를 먼저 호출하세요. 예시는 `src/app/page.tsx` 참고.
- PostgreSQL로 바꾸려면 `schema.prisma`의 provider, `.env`의 `DATABASE_URL`, `src/lib/prisma.ts`의 어댑터(`@prisma/adapter-pg`)를 변경하세요.
