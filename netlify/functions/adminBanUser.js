const {
  DEFAULT_ADMIN_EMAIL,
  FieldValue,
  HttpApiError,
  handlePreflightAndAuth,
  handleError,
  json,
} = require("./_firebase");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event, { requireAdmin: true });
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db, adminAuth, uid: adminUid, decoded, body } = authCtx;
    const adminEmail = decoded.email || DEFAULT_ADMIN_EMAIL;
    const targetUserId = String(body.targetUserId || "").trim();
    if (!targetUserId) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "targetUserId is required.");
    }

    const action = String(
      body.action || (typeof body.ban === "boolean" ? (body.ban ? "BLOCK" : "UNBLOCK") : "")
    )
      .trim()
      .toUpperCase();

    const userRef = db.collection("users").doc(targetUserId);

    if (action === "UPDATE_PASSWORD") {
      const pass = String(body.newPassword || "");
      if (pass.length < 8) {
        throw new HttpApiError(
          400,
          "INVALID_ARGUMENT",
          "New password must be at least 8 characters."
        );
      }
      await adminAuth.updateUser(targetUserId, { password: pass });
      await db.collection("audit_logs").add({
        adminId: adminUid,
        adminEmail,
        action: "USER_PASSWORD_CHANGED",
        targetUserId,
        details: `Admin updated password for ${targetUserId}`,
        createdAt: FieldValue.serverTimestamp(),
      });
      return json(200, { success: true, action, targetUserId }, event);
    }

    if (action === "DELETE_USER") {
      const snap = await userRef.get();
      const uData = snap.exists ? snap.data() || {} : {};
      const targetEmail = String(uData.email || "")
        .trim()
        .toLowerCase();
      const primaryEmail = String(process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL)
        .trim()
        .toLowerCase();

      if (targetEmail && targetEmail === primaryEmail) {
        throw new HttpApiError(
          400,
          "FORBIDDEN",
          "Cannot delete primary admin account."
        );
      }
      if (uData.phone) {
        const cleanPhone = String(uData.phone).replace(/\D/g, "").slice(-10);
        if (/^[6-9][0-9]{9}$/.test(cleanPhone)) {
          await db
            .collection("phone_index")
            .doc(cleanPhone)
            .delete()
            .catch(() => {});
        }
      }
      if (uData.referralCode) {
        await db
          .collection("referral_codes")
          .doc(String(uData.referralCode))
          .delete()
          .catch(() => {});
      }
      if (uData.publicId) {
        await db
          .collection("user_ids")
          .doc(String(uData.publicId))
          .delete()
          .catch(() => {});
      }
      await db.collection("leaderboard").doc(targetUserId).delete().catch(() => {});
      await userRef.delete().catch(() => {});
      await adminAuth.deleteUser(targetUserId).catch(() => {});
      await db.collection("audit_logs").add({
        adminId: adminUid,
        adminEmail,
        action: "USER_DELETED",
        targetUserId,
        details: `Deleted user ${uData.email || targetUserId}`,
        createdAt: FieldValue.serverTimestamp(),
      });
      return json(200, { success: true, action, targetUserId }, event);
    }

    if (action !== "BLOCK" && action !== "UNBLOCK") {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "Invalid action or ban flag.");
    }

    const ban = action === "BLOCK";
    const reason = String(body.reason || (ban ? "Blocked by Admin" : "")).trim();
    await adminAuth.updateUser(targetUserId, { disabled: ban }).catch(() => {});

    const patch = {
      accountStatus: ban ? "BANNED" : "ACTIVE",
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (ban && reason) {
      patch.banReason = reason.slice(0, 300);
    } else if (!ban) {
      patch.banReason = "";
    }

    await userRef.update(patch);
    await db.collection("audit_logs").add({
      adminId: adminUid,
      adminEmail,
      action: ban ? "USER_BLOCKED" : "USER_UNBANNED",
      targetUserId,
      details: `${ban ? "Blocked" : "Unblocked"} user ${targetUserId}${
        reason ? ` (${reason})` : ""
      }`.slice(0, 500),
      createdAt: FieldValue.serverTimestamp(),
    });

    return json(
      200,
      {
        success: true,
        targetUserId,
        accountStatus: ban ? "BANNED" : "ACTIVE",
        banned: ban,
      },
      event
    );
  } catch (err) {
    return handleError(err, event, "adminBanUser");
  }
};
