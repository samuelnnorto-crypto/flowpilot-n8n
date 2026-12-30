# FlowPilot

[Try the workflow](https://samuelnnorto-crypto.github.io/flowpilot-n8n/) · [Download n8n JSON](https://samuelnnorto-crypto.github.io/flowpilot-n8n/workflow/flowpilot.json) · [Operator runbook](docs/runbook.md) · [中文说明](#中文说明)

A repair request fails twice. A third attempt reaches the desk. Now press **Replay same ID**. The receipt still has one write. A second example puts a refund on hold even when the classifier is sure about its destination.

[![FlowPilot routing the third attempt to Repairs](docs/preview.png)](https://samuelnnorto-crypto.github.io/flowpilot-n8n/)

## Three ways to inspect the same rules

1. **Browser**. Run one of four cases, change the message or simulate up to three service errors. Select **Classifier** to see input terms and per-queue scores. In **Event log**, reopen a request or export the audit trail without the original message body.
2. **n8n**. Import [the inactive workflow](workflow/flowpilot.json) on an isolated instance and choose **Execute workflow**. The sample includes one scripted approval. Compare the final node with the [expected receipt](workflow/receipt.json). For interactive decisions use the browser. The webhook branch accepts an ordered batch with the same schema as [request.json](workflow/request.json).
3. **Local HTTP**. With Node.js 24 installed, run `node local.mjs`, then from another terminal run the following in this directory. The server keeps state between calls until it stops.

```sh
curl -H "Content-Type: application/json" --data-binary @workflow/request.json http://127.0.0.1:9893/events
```

## Verification and limits

Run `npm test` for the model, duplicate handling, review decisions, retries, webhook rollback and exported code checks. Run `npm run build` to regenerate the n8n JSON and fixtures from [engine.js](engine.js). The browser and Node components have no third-party runtime dependencies.

The manual import was exercised in n8n 2.50.21. Its final JSON matched the fixture, including two outbox records, one parked request, one pending review and a suppressed duplicate. Each n8n execution starts with a fresh ledger. The browser keeps a separate state in the current tab.

This is a test bench. The 24 invented training messages support four English queues. Multinomial Naive Bayes scores are uncalibrated. A rule holds payment terms, sparse text or weak scores for a person. Delays and the service desk are simulated. The endpoint has no identity checks. Use synthetic data and keep it local. A deployed service would need authenticated decisions, durable deduplication and delivery monitoring. No live CRM, generated emails or paid AI service are involved.

Built as an independent, AI-assisted project. Manrope and IBM Plex Mono are distributed with their licenses in [fonts](fonts/).

---

## 中文说明

[在线演示](https://samuelnnorto-crypto.github.io/flowpilot-n8n/) · [工作流文件](workflow/flowpilot.json) · [操作手册](docs/runbook.md#中文排查步骤)

维修工单连续两次遇到 503，第三次才写入。点 **Replay same ID** 重放原请求，可以看到系统拦截重复写入。选择退款样例后，可以手动批准、转到其他队列，或拒绝处理。

### 复现方式

1. 网页里有四种样例，可改英文内容和失败次数。点分类节点查看命中的词和各队列得分。在事件日志中查看旧工单，或下载不含消息正文的记录。
2. 在隔离的 n8n 实例中导入未启用的工作流，手动运行。样例内置一次审批事件。对照 [预期结果](workflow/receipt.json) 可以检查两条写入、一条待重试、一条待确认和一次去重。每次工作流执行使用独立数据。
3. 用 Node.js 24 运行 `node local.mjs`，按英文部分的 curl 命令提交样例。服务仅监听本机，重启会清空状态。用 `npm test` 运行测试，`npm run build` 重建工作流。

### 适用范围

用 24 条虚构英文工单训练朴素贝叶斯分类器，分数没有经过概率校准。涉及付款、信息不足或分类不明确的消息都会转人工处理。网页审批需要手动操作。工单写入和等待时间均为模拟。样例没有身份认证和持久化数据库，只供本地测试，不要提交客户数据或将示例端点公开。

此独立作品使用 AI 辅助开发与测试。字体许可见 [fonts](fonts/)。
