// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DeviceAuthorizationForm, DeviceAuthorizationStatus, parseDeviceDecisionForm } from "../server/DeviceAuthorizationForm.js";
import { DeviceAuthorizationConsent } from "../client/DeviceAuthorizationConsent.js";

const props={userCode:"CATSD-PGSXX",clientName:"Trusted client",scopes:[{label:"Read analytics"}],accountLabel:"user@example.com",expiresAt:new Date(Date.now()+600000).toISOString(),appName:"Example"};
function doc(markup:string){const node=document.createElement("div");node.innerHTML=markup;return node;}
const form=(fields:Record<string,string>)=>{const data=new FormData();for(const [key,value] of Object.entries(fields))data.append(key,value);return data;};
describe("device native form",()=>{
  it("renders a usable native POST and browser-required match checkbox with no hydration",()=>{
    const markup=renderToStaticMarkup(<DeviceAuthorizationForm {...props} action="/device/decision" reviewProof="test-proof"/>), node=doc(markup);
    const native=node.querySelector("form")!;
    expect(native.getAttribute("method")).toBe("post");expect(native.getAttribute("action")).toBe("/device/decision");
    expect(node.querySelector<HTMLInputElement>('input[name="code_matched"]')?.required).toBe(true);
    expect(node.querySelector<HTMLButtonElement>('button[value="deny"]')?.formNoValidate).toBe(true);
    expect(node.querySelector<HTMLButtonElement>('button[value="approve"]')?.formNoValidate).toBe(false);
    expect(node.querySelector<HTMLInputElement>('input[name="user_code"]')?.value).toBe("CATSD-PGSXX");
    expect(node.querySelector<HTMLInputElement>('input[name="review_proof"]')?.value).toBe("test-proof");
    expect(node.querySelector("a")?.getAttribute("href")).toBe("mailto:user@example.com");
    expect(markup).not.toContain("device_code");
  });
  it("renders no form for missing proof, external action or expired code",()=>{
    for(const p of [{action:"/device/decision"},{action:"https://evil.test",reviewProof:"proof"},{action:"/device/decision",reviewProof:"proof",expiresAt:"2000-01-01T00:00:00Z"}]){
      expect(doc(renderToStaticMarkup(<DeviceAuthorizationForm {...props} {...p}/>)).querySelector("form")).toBeNull();
    }
  });
  it("parses actual posted fields, rejects duplicates and approval without match; denial has no match requirement",()=>{
    const base={user_code:"CATSD-PGSXX",decision:"approve",review_proof:"proof"};
    expect(parseDeviceDecisionForm(form(base))).toBeNull();
    expect(parseDeviceDecisionForm(form({...base,code_matched:"yes"}))).toEqual({userCode:"CATSD-PGSXX",decision:"approve",codeMatched:true,reviewProof:"proof"});
    expect(parseDeviceDecisionForm(form({...base,decision:"deny"}))).toMatchObject({decision:"deny",codeMatched:false});
    const duplicate=form({...base,code_matched:"yes"});duplicate.append("decision","deny");expect(parseDeviceDecisionForm(duplicate)).toBeNull();
  });
  it("uses explicit email link in both variants, never arbitrary labels as href",()=>{
    const client=doc(renderToStaticMarkup(<DeviceAuthorizationConsent {...props} confirmAction={async()=>({status:"approved"})}/>));
    expect(client.querySelector("a")?.getAttribute("href")).toBe("mailto:user@example.com");
    const arbitrary=doc(renderToStaticMarkup(<DeviceAuthorizationForm {...props} accountLabel="https://evil.test" action="/device/decision" reviewProof="proof"/>));
    expect(arbitrary.querySelector("a")).toBeNull();
    expect(arbitrary.textContent).toContain("https://evil.test");
  });
  it("renders durable consumed state as server markup",()=>{
    const node=doc(renderToStaticMarkup(<DeviceAuthorizationStatus status="consumed"/>));expect(node.textContent).toContain("received its authorization");expect(node.querySelector("form")).toBeNull();
  });
});
