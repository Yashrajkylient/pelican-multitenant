"use client";

import { getHelpSupport, getHelpSupportTypes } from "@/services/helpService";
import { HelpSupportData, type HelpSupportDocument, HelpSupportType } from "@/types/helpTypes";
import { Headset, Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";

import DeleteAccountDialog from "@/components/helpSupport/DeleteAccount";
import { DocumentPreviewModal } from "@/components/helpSupport/DocumentPreviewModal";
import RaiseTicketDialog from "@/components/helpSupport/RaiseTicket";
import MainLayout from "@/components/layouts/MainLayout";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import { sanitizeUrl } from "@/lib/utils";

export default function Help() {
  const [supportTypes, setSupportTypes] = useState<HelpSupportType[]>([]);
  const [activeTab, setActiveTab] = useState<number | null>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [helpData, setHelpData] = useState<HelpSupportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [showRaiseTicket, setShowRaiseTicket] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{
    type: "image" | "video";
    url: string;
  } | null>(null);

  // Fetch support types on mount
  useEffect(() => {
    const fetchTypes = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await getHelpSupportTypes();
        if (response.data && response.data.length > 0) {
          setSupportTypes(response.data);
          // Set first tab as active
          setActiveTab(0);
        }
      } catch (err: unknown) {
        setError((err as { message?: string } | null)?.message || "Failed to load help types");
      } finally {
        setLoading(false);
      }
    };

    fetchTypes();
  }, []);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery.trim()), 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch help support data when tab changes or search changes
  useEffect(() => {
    if (activeTab !== null && supportTypes.length > 0) {
      const selectedType = supportTypes[activeTab];
      if (selectedType) {
        const fetchData = async () => {
          try {
            setLoadingQuestions(true);
            setError(null);
            const params: Record<string, unknown> = {
              support_type_id: selectedType.id,
            };

            if (debouncedSearchQuery) {
              params.search = debouncedSearchQuery;
            }

            const response = await getHelpSupport(params);
            if (response.data) {
              setHelpData(response.data);
            }
          } catch (err: unknown) {
            setError(
              (err as { message?: string } | null)?.message || "Failed to load help content"
            );
          } finally {
            setLoadingQuestions(false);
          }
        };

        fetchData();
      }
    }
  }, [activeTab, supportTypes, debouncedSearchQuery]);

  const handleTabChange = (index: number) => {
    setActiveTab(index);
    setOpenIndex(null);
    setSearchQuery("");
  };

  const renderInstructionsWithClick = (text: string, onClick: () => void) => {
    const parts = text.split(/(click here)/i);

    return parts.map((part, index) =>
      part.toLowerCase() === "click here" ? (
        <button
          key={index}
          type="button"
          onClick={onClick}
          className="text-[#FF5500] underline font-medium bg-transparent p-0 inline"
        >
          click here
        </button>
      ) : (
        <span key={index}>{part}</span>
      )
    );
  };

  return (
    <MainLayout>
      <FullScreenLoader isLoading={loading} />
      <div className="space-y-6">
        {/* Header */}
        {/* Header */}
        <div className="sticky top-0 z-20 bg-white dark:bg-slate-900 pb-4">
          <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center">
              <Headset className="h-6 w-6 mr-3" />
              Help &amp; Support
            </h1>

            <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto lg:items-center lg:justify-end">
              <div className="relative flex-1 lg:flex-none">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search here"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="border border-gray-300 rounded-md px-4 py-2 pl-9 w-full sm:w-64 lg:w-72 focus:outline-none focus:ring-2 focus:ring-[#FF5500]"
                />
              </div>

              <button
                className="bg-[#FF5500] text-white py-2 px-6 whitespace-nowrap rounded-md w-full sm:w-auto"
                onClick={() => setShowRaiseTicket(true)}
              >
                Raise a ticket
              </button>
            </div>
          </div>
        </div>

        {/* Error state */}
        {error && !loading && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md">
            {error}
          </div>
        )}

        {/* Tabs */}
        {!loading && supportTypes.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {supportTypes.map((type, index) => (
              <button
                key={type.id}
                onClick={() => handleTabChange(index)}
                className={`text-sm font-medium transition-all border px-6 py-2 rounded-full
                  ${
                    activeTab === index
                      ? "bg-[#FF5500] text-white border-[#FF5500]"
                      : "border-[#C4D3F2] text-gray-500 hover:text-[#FF5500]"
                  }`}
              >
                {type.name}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        {!loading && activeTab !== null && (
          <div className="mt-4 scroll-content-section overflow-auto">
            {loadingQuestions ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-[#FF5500]" />
              </div>
            ) : helpData && helpData.questions && helpData.questions.length > 0 ? (
              <div className="space-y-4">
                {helpData.questions
                  .filter(q => q.is_active)
                  .map((item, index) => (
                    <div key={item.id} className="border-b border-[#ECF1FA] pb-2">
                      <button
                        onClick={() => setOpenIndex(openIndex === index ? null : index)}
                        className="w-full flex justify-between items-center px-2 py-3 text-left text-sm md:text-base font-medium text-[#242424]"
                      >
                        {item.questions}
                        <span
                          className={`transition-transform duration-300 ${
                            openIndex === index ? "rotate-180" : ""
                          }`}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-5 w-5 -rotate-90"
                          >
                            <path d="m15 18-6-6 6-6" />
                          </svg>
                        </span>
                      </button>

                      {openIndex === index && (
                        <>
                          <div className="px-2 py-3 pt-0 text-[#4A4950] text-xs md:text-sm">
                            {renderInstructionsWithClick(item.instructions, () => {
                              setShowDeleteAccount(true);
                            })}
                          </div>
                          {/* Documents */}
                          {item.documents && item.documents.length > 0 && (
                            <div className="flex gap-4 flex-wrap pt-2">
                              {item.documents.map((doc: HelpSupportDocument) => {
                                const docRec = doc;
                                const safeUrl = sanitizeUrl(docRec.doc_url.trim(), "");

                                if (docRec.doc_type === "link") {
                                  return (
                                    <a
                                      key={docRec.id}
                                      href={sanitizeUrl(safeUrl, "#")}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[#FF5500] underline text-sm"
                                    >
                                      Open Link
                                    </a>
                                  );
                                }

                                return (
                                  <button
                                    key={docRec.id}
                                    onClick={() =>
                                      setPreviewDoc({
                                        type: docRec.doc_type as "image" | "video",
                                        url: safeUrl,
                                      })
                                    }
                                    className="text-[#FF5500] underline text-sm"
                                  >
                                    {docRec.doc_type === "image" ? "View Image" : "Play Video"}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
              </div>
            ) : (
              <div className="bg-white border border-[#ECF1FA] rounded-lg p-6 text-center">
                <p className="text-[#4A4950] text-sm">
                  {searchQuery
                    ? "No results found for your search."
                    : "No questions available for this support type."}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
      {showRaiseTicket && (
        <RaiseTicketDialog open={showRaiseTicket} onClose={() => setShowRaiseTicket(false)} />
      )}
      {showDeleteAccount && (
        <DeleteAccountDialog open={showDeleteAccount} onClose={() => setShowDeleteAccount(false)} />
      )}
    </MainLayout>
  );
}
