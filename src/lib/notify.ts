import type { Item } from "./types";

/**
 * 可选低库存提醒：配置 WEBHOOK_URL 环境变量后，
 * 物品库存跌至预警线及以下时自动推送消息至企业微信 / 钉钉 / 飞书群。
 */
export async function sendLowStockAlert(item: Item): Promise<void> {
  const webhookUrl = process.env.WEBHOOK_URL?.trim();
  if (!webhookUrl) return;

  const statusText = item.stock === 0 ? "已缺货" : "库存偏低";
  const content = [
    `【办公室物资${statusText}提醒】`,
    `物品：${item.emoji} ${item.name}（${item.category}）`,
    `当前库存：${item.stock} ${item.unit}（预警线：${item.minStock} ${item.unit}）`,
    item.location ? `位置：${item.location}` : null,
    `请行政同事及时安排补货。`,
  ]
    .filter(Boolean)
    .join("\n");

  // 兼容企业微信 / 钉钉 / 飞书文本消息结构
  const isFeishu = webhookUrl.includes("feishu") || webhookUrl.includes("larksuite");
  const body = isFeishu
    ? { msg_type: "text", content: { text: content } }
    : { msgtype: "text", text: { content } };

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });
  } catch (err) {
    console.warn("[notify] 低库存提醒发送失败:", err);
  }
}
