"use client";

import { SegmentedPillControl } from "@/components/ui/SegmentedPillControl";
import { netpulseApi } from "@/lib/api";
import { postStatusNotice } from "@/store/useNetPulseStore";
import type { EmailAlertLog } from "@/types/netpulse";
import React, { useEffect, useState } from "react";

export function AlertDeliveryPanel() {
  const [alertTab, setAlertTab] = useState<"compose" | "outbox">("compose");
  const [showSmtp, setShowSmtp] = useState<boolean>(false);
  const [expandedMailId, setExpandedMailId] = useState<number | null>(null);
  const [recipientEmail, setRecipientEmail] = useState<string>("");
  const [emailSubject, setEmailSubject] = useState<string>(
    "[NetPulse] Security & QoS Alert"
  );
  const [customNote, setCustomNote] = useState<string>(
    "Automated security & connectivity summary from NetPulse."
  );
  const [smtpHost, setSmtpHost] = useState<string>("");
  const [smtpPort, setSmtpPort] = useState<number>(587);
  const [smtpUser, setSmtpUser] = useState<string>("");
  const [smtpPass, setSmtpPass] = useState<string>("");
  const [sendingEmail, setSendingEmail] = useState<boolean>(false);
  const [emailStatus, setEmailStatus] = useState<string>("");
  const [outbox, setOutbox] = useState<EmailAlertLog[]>([]);

  useEffect(() => {
    netpulseApi
      .getEmailOutbox()
      .then((res) => {
        if (res.outbox.length > 0) setOutbox(res.outbox);
      })
      .catch(() => {});
  }, []);

  const handleSendAlertEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientEmail.trim()) {
      postStatusNotice(
        "info",
        "No Recipient Email",
        "Please enter a recipient email address."
      );
      return;
    }
    setSendingEmail(true);
    setEmailStatus("Sending...");
    try {
      const res = await netpulseApi.sendAlertEmail({
        recipient_email: recipientEmail,
        subject: emailSubject,
        custom_message: customNote,
        smtp_host: smtpHost,
        smtp_port: smtpPort,
        smtp_username: smtpUser || undefined,
        smtp_password: smtpPass || undefined,
      });
      setEmailStatus(res.message);
      const outRes = await netpulseApi.getEmailOutbox();
      setOutbox(outRes.outbox);
      postStatusNotice("success", "Alert Email Dispatched", res.message);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to dispatch alert email.";
      setEmailStatus(msg);
      postStatusNotice("error", "Email Dispatch Failed", msg);
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-heading font-semibold text-slate-900">
            Alert Delivery
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Email dispatch &amp; local outbox
          </p>
        </div>

        <SegmentedPillControl
          size="sm"
          options={[
            { id: "compose", label: "Compose" },
            { id: "outbox", label: "Outbox", count: outbox.length },
          ]}
          value={alertTab}
          onChange={(v) => setAlertTab(v)}
        />
      </div>

      {alertTab === "compose" ? (
        <form onSubmit={handleSendAlertEmail} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-heading font-medium text-slate-500 mb-1.5">
                Recipient
              </label>
              <input
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="admin@organization.com"
                className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-2.5 font-mono text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label className="block font-heading font-medium text-slate-500 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-2.5 text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block font-heading font-medium text-slate-500 mb-1.5">
              Note
            </label>
            <input
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-2.5 text-slate-700 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
            />
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowSmtp((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-heading font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <svg
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  showSmtp ? "rotate-180" : ""
                }`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
              <span>SMTP settings</span>
              <span className="font-typewriter text-[11px] text-slate-400">
                {smtpHost ? `· ${smtpHost}:${smtpPort}` : "· Not configured"}
              </span>
            </button>

            {showSmtp && (
              <div className="mt-4 p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-heading font-medium text-slate-500 mb-1.5">
                    Server &amp; Port
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="smtp.gmail.com"
                      className="flex-1 bg-white border border-slate-200 rounded-xl px-3.5 py-2 font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                    />
                    <input
                      type="number"
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(Number(e.target.value))}
                      className="w-20 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-heading font-medium text-slate-500 mb-1.5">
                    Credentials (Optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={smtpUser}
                      onChange={(e) => setSmtpUser(e.target.value)}
                      placeholder="Username"
                      className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                    />
                    <input
                      type="password"
                      value={smtpPass}
                      onChange={(e) => setSmtpPass(e.target.value)}
                      placeholder="Password"
                      className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={sendingEmail}
              className="px-6 py-2.5 rounded-full hyper-hero-gradient hover:brightness-105 disabled:opacity-50 text-white font-heading font-semibold text-xs transition-all duration-200 ease-out cursor-pointer"
            >
              {sendingEmail ? "Sending..." : "Send Alert"}
            </button>

            {emailStatus && (
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-typewriter text-emerald-600 text-[11px] truncate max-w-[270px]">
                  {emailStatus}
                </span>
                {outbox.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAlertTab("outbox")}
                    className="text-xs font-heading font-medium text-blue-600 hover:text-blue-700 shrink-0 cursor-pointer"
                  >
                    View outbox
                  </button>
                )}
              </div>
            )}
          </div>
        </form>
      ) : (
        <div className="space-y-3 max-h-72 overflow-y-auto custom-scrollbar">
          {outbox.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No alerts sent yet.
            </div>
          ) : (
            outbox.map((mail) => {
              const open = expandedMailId === mail.id;
              return (
                <div
                  key={mail.id}
                  onClick={() => setExpandedMailId(open ? null : mail.id)}
                  className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 hover:border-slate-300 text-xs space-y-1.5 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 font-typewriter text-[11px]">
                    <span className="text-blue-600 font-medium truncate">
                      {mail.recipient_email}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold shrink-0">
                      {mail.delivery_mode}
                    </span>
                  </div>
                  <div className="text-slate-900 font-heading font-semibold">
                    {mail.subject}
                  </div>
                  <pre
                    className={`text-[11px] text-slate-500 whitespace-pre-wrap font-mono leading-relaxed ${
                      open ? "" : "line-clamp-2"
                    }`}
                  >
                    {mail.body_preview}
                  </pre>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
