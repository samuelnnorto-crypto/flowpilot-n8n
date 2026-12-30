# Recover a parked service request

[Open the lab](https://samuelnnorto-crypto.github.io/flowpilot-n8n/) · [中文排查步骤](#中文排查步骤)

A request can be missing from the outbox for two very different reasons. A human may need to review it, or all three attempts may have failed. The event log tells you which action is safe.

## Reproduce a failed delivery

1. Choose **Exhaust the retry limit**. Select **Retry** in the diagram.
2. Check the same request ID at 0, 1 and 3 simulated seconds. Each attempt returns 503. There is no outbox entry.
3. Choose **Replay same ID**. The duplicate is recorded. The request is still parked.
4. Choose **Retry now** to simulate service recovery. The fourth attempt adds one entry. Select **Outbox** to inspect it.
5. Export the JSON in **Event log**. Filter the history and outbox by ID before comparing counts.

## Check a decision

Select **Review a refund**, then **Classifier**. A high score does not override the payment rule. Select **Approval**, decide where to route the ticket and click **Approve routing** or **Decline**. Approving a route does not authorize a payment. Declined records cannot be retried.

| Observed state | Next action | Expected effect |
| --- | --- | --- |
| review | approve with a queue or decline | Try delivery or close the case |
| parked | retry after recovery | Add one attempt in the supplied fixture |
| delivered | replay identical request | Keep one entry and record the duplicate |
| any existing ID | submit different text under that ID | Preserve original and log conflict |

## Reproduce the n8n result

Use a separate n8n test profile. Import the JSON with the editor's file import action and keep the workflow inactive. The manual trigger sends six events to three Code nodes. The posted batch branch accepts one object, an array, or an object with an events array. Both branches produce a single receipt. The webhook is unauthenticated. Only use the editor's test URL on a private instance with invented inputs. A batch holds 1 to 40 events.

For a disposable CLI test profile, use these commands from the project root. Importing twice in the same test profile may replace the earlier sample with the same ID.

```sh
n8n import:workflow --input=workflow/flowpilot.json
n8n execute --id FP9labReplay2026 --rawOutput
```

Compare the JSON from **Review and dispatch** with [receipt.json](../workflow/receipt.json). The example approval is just a fixture event. The test desk only records routing outcomes. In a real integration, capture approvals through a trusted service and persist the idempotency key before making a network call.

## 中文排查步骤

1. 选 **Exhaust the retry limit**，核对同一编号在模拟时间 0、1、3 秒出现三次 503。此时没有工单写入。
2. 点 **Replay same ID**，记录显示去重，工单仍待恢复。点 **Retry now** 后，第 4 次尝试才生成一条写入。
3. 选 **Review a refund**。即使分类得分较高，涉及退款仍需人工确认。批准只代表允许转交队列，不会操作资金。
4. 在 **Event log** 导出 JSON，按编号核对事件与结果。不同内容使用旧编号会被标为冲突，旧记录保留。
5. n8n 手动执行的最后一个节点应与样例回执一致。每次执行单独处理整批数据，测试环境不保存跨批次去重状态。
