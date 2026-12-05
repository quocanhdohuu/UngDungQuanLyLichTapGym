import { Hono } from "hono";
import { getSupabaseAdmin } from "../lib/supabase.ts";
import { comparePassword, hashPassword, issueToken } from "../lib/session.ts";

export const authRoutes = new Hono();

// POST /auth/register
authRoutes.post("/register", async (c) => {
  try {
    const body = await c.req.json();
    const { fullName, email, password, confirmPassword, agreeTerms } = body;

    if (!fullName || !email || !password) {
      return c.json({ message: "Vui lòng nhập đầy đủ họ tên, email và mật khẩu" }, 400);
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return c.json({ message: "Mật khẩu xác nhận không khớp" }, 400);
    }
    if (agreeTerms === false) {
      return c.json({ message: "Bạn cần đồng ý với điều khoản sử dụng" }, 400);
    }

    const sb = getSupabaseAdmin();
    const cleanEmail = String(email).trim().toLowerCase();
    const username = cleanEmail.split("@")[0] + "_" + Math.floor(1000 + Math.random() * 9000);

    const { data: existing } = await sb
      .from("Accounts")
      .select("accountId")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (existing) {
      return c.json({ message: "Email này đã được đăng ký" }, 409);
    }

    const hashedPassword = await hashPassword(password);
    const { data: acc, error: accErr } = await sb
      .from("Accounts")
      .insert({
        username,
        email: cleanEmail,
        password: hashedPassword,
        role: "GYM_USER",
        status: "ACTIVE",
      })
      .select("accountId, username, email, role, status, createdAt")
      .single();

    if (accErr || !acc) {
      return c.json({ message: accErr?.message || "Không thể tạo tài khoản" }, 500);
    }

    const { data: profile, error: profErr } = await sb
      .from("GymUsers")
      .insert({
        accountId: acc.accountId,
        fullName: String(fullName).trim(),
        level: "BEGINNER",
        status: "ACTIVE",
      })
      .select("profileId, fullName, level, status")
      .single();

    if (profErr) {
      return c.json({ message: profErr.message }, 500);
    }

    return c.json(
      {
        message: "Đăng ký tài khoản thành công",
        data: { ...acc, ...profile },
      },
      201,
    );
  } catch (err) {
    return c.json({ message: err instanceof Error ? err.message : "Đăng ký thất bại" }, 500);
  }
});

// POST /auth/login
authRoutes.post("/login", async (c) => {
  try {
    const { email, password } = await c.req.json();
    if (!email || !password) {
      return c.json({ message: "Vui lòng nhập email và mật khẩu" }, 400);
    }

    const sb = getSupabaseAdmin();
    const cleanInput = String(email).trim();

    const { data: account } = await sb
      .from("Accounts")
      .select("*")
      .or(`email.ilike.${cleanInput},username.ilike.${cleanInput}`)
      .maybeSingle();

    if (!account) {
      return c.json({ message: "Tài khoản không tồn tại" }, 401);
    }
    if (account.status !== "ACTIVE") {
      return c.json({ message: "Tài khoản đang bị khóa hoặc chưa kích hoạt" }, 403);
    }

    const valid = await comparePassword(password, account.password);
    if (!valid) {
      return c.json({ message: "Mật khẩu không chính xác" }, 401);
    }

    const expiration = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: sessionRow, error: sessErr } = await sb
      .from("LoginSessions")
      .insert({
        accountId: account.accountId,
        expiration,
        status: "ACTIVE",
      })
      .select("loginSessionId, loginTime, expiration, status")
      .single();

    if (sessErr || !sessionRow) {
      return c.json({ message: "Không thể khởi tạo phiên đăng nhập" }, 500);
    }

    let profileData: Record<string, unknown> = {};
    let accessToken: string | undefined;

    if (account.role === "GYM_USER") {
      const { data: gymUser } = await sb
        .from("GymUsers")
        .select("profileId, fullName, gender, level, goal, sessionsPerWeek, status")
        .eq("accountId", account.accountId)
        .maybeSingle();

      if (gymUser) {
        profileData = {
          profileId: gymUser.profileId,
          fullName: gymUser.fullName,
          gender: gymUser.gender,
          level: gymUser.level,
          goal: gymUser.goal,
          sessionsPerWeek: gymUser.sessionsPerWeek,
          profileStatus: gymUser.status,
        };
        accessToken = await issueToken({
          accountId: account.accountId,
          profileId: gymUser.profileId,
          loginSessionId: sessionRow.loginSessionId,
        });
      }
    }

    const resultData = {
      accountId: account.accountId,
      username: account.username,
      email: account.email,
      role: account.role,
      status: account.status,
      loginSessionId: sessionRow.loginSessionId,
      loginTime: sessionRow.loginTime,
      expiration: sessionRow.expiration,
      ...profileData,
      ...(accessToken ? { accessToken } : {}),
    };

    return c.json({ message: "Đăng nhập thành công", data: resultData }, 200);
  } catch (err) {
    return c.json({ message: err instanceof Error ? err.message : "Đăng nhập thất bại" }, 500);
  }
});

// POST /auth/logout
authRoutes.post("/logout", async (c) => {
  try {
    const { accountId, loginSessionId } = await c.req.json();
    if (!accountId || !loginSessionId) {
      return c.json({ message: "Vui lòng nhập accountId và loginSessionId" }, 400);
    }

    const sb = getSupabaseAdmin();
    await sb
      .from("LoginSessions")
      .update({ status: "LOGGED_OUT" })
      .eq("accountId", accountId)
      .eq("loginSessionId", loginSessionId);

    return c.json({ message: "Đăng xuất thành công", data: { accountId, loginSessionId } }, 200);
  } catch (err) {
    return c.json({ message: err instanceof Error ? err.message : "Đăng xuất thất bại" }, 500);
  }
});
