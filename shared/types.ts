export type ProviderKind='ai'|'social'|'custom';
export interface Provider{id:string;name:string;kind:ProviderKind;entryUrl:string;allowedHosts:string[];description:string}
export interface Account{id:string;providerId:string;alias:string;entryUrl:string;allowedHosts:string[];createdAt:string;updatedAt:string;lastOpenedAt?:string;sortOrder:number}
export interface Settings{warmPoolSize:number;restoreLastAccount:boolean}
export interface ViewState{accountId:string;url:string;title:string;loading:boolean;error?:string;canGoBack:boolean;canGoForward:boolean;warm:boolean}
export interface Snapshot{providers:Provider[];accounts:Account[];settings:Settings;activeAccountId:string|null;views:Record<string,ViewState>;notice?:string}
export interface CreateAccountInput{providerId:string;alias?:string;customUrl?:string}
export const partitionFor=(id:string)=>`persist:account-${id}`;
