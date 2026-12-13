/**
 * Sends a clean, structured deploy-regression alert
 * to Discord (Rich Embed) or Slack (Block Kit).
 */
export async function sendRegressionWebhook({
  webhookUrl,
  projectName,
  baseline,
  target,
  regressedRoutes,
}) {
  if (!webhookUrl) {
    return { sent: false, reason: "No webhook URL configured" };
  }

  const isDiscord =
    webhookUrl.includes("discord.com/api/webhooks") ||
    webhookUrl.includes("discordapp.com/api/webhooks");

  const routes = Array.isArray(regressedRoutes) ? regressedRoutes : [];
  const safeProject = String(projectName || "APie Project");
  const safeBaseline = String(baseline || "unknown");
  const safeTarget = String(target || "unknown");

  let payload;

  if (isDiscord) {
    // Top 3 inline summary cards + up to 8 affected route rows
    const fields = [
      {
        name: "Baseline",
        value: `\`${safeBaseline}\``,
        inline: true,
      },
      {
        name: "Target Deploy",
        value: `\`${safeTarget}\``,
        inline: true,
      },
      {
        name: "Regressed Routes",
        value: `**${routes.length}** endpoint${routes.length === 1 ? "" : "s"}`,
        inline: true,
      },
      ...routes.slice(0, 8).map((r) => {
        const routeLabel = String(r.route || "Unknown route").slice(0, 100);
        const reasonsList = (r.reasons || ["Regression detected"])
          .map((reason) => `▸ ${reason}`)
          .join("\n")
          .slice(0, 400);

        return {
          name: `\`${routeLabel}\``,
          value: reasonsList,
          inline: false,
        };
      }),
    ];

    const remaining = routes.length - 8;
    if (remaining > 0) {
      fields.push({
        name: "More Routes Affected",
        value: `+${remaining} additional endpoint${remaining === 1 ? "" : "s"} regressed.`,
        inline: false,
      });
    }

    payload = {
      username: "APie Monitor",
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: `▲ Deploy Regression Detected — ${safeProject}`,
          description: `Release \`${safeTarget}\` degraded relative to \`${safeBaseline}\`.`,
          color: 0xdc2626, // Clean crimson red accent bar
          fields,
          footer: {
            text: "APie Observability • Deploy Regression Guard",
          },
          timestamp: new Date().toISOString(),
        },
      ],
    };
  } else {
    // Slack Block Kit layout (clean cards & structured fields)
    const routeBlocks = routes.slice(0, 8).map((r) => {
      const reasons = (r.reasons || ["Regression detected"])
        .map((reason) => `• ${reason}`)
        .join("\n");

      return {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*
\`${r.route}\`*\n${reasons}`,
        },
      };
    });

    payload = {
      text: `Deploy Regression Detected — ${safeProject} (${safeBaseline} → ${safeTarget})`,
      blocks: [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: `▲ Deploy Regression Detected — ${safeProject}`,
          },
        },
        {
          type: "section",
          fields: [
            { type: "mrkdwn", text: `*Baseline:*\n\`${safeBaseline}\`` },
            { type: "mrkdwn", text: `*Target Deploy:*\n\`${safeTarget}\`` },
          ],
        },
        { type: "divider" },
        ...routeBlocks,
      ],
    };
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return {
        sent: false,
        reason: `Webhook responded with HTTP ${response.status}`,
      };
    }

    return { sent: true };
  } catch (error) {
    return {
      sent: false,
      reason: error.message,
    };
  }
}
